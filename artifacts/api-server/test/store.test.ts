import test, { after } from "node:test";
import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
const testUrl = process.env.TEST_DATABASE_URL;
if (!testUrl || !new URL(testUrl).pathname.endsWith("_test"))
  throw new Error(
    "Set TEST_DATABASE_URL to an isolated database ending in _test. Apply the schema first.",
  );
process.env.DATABASE_URL = testUrl;
process.env.JWT_SECRET = randomBytes(32).toString("hex");
process.env.REFRESH_SECRET = randomBytes(32).toString("hex");
const imageDirectory = await mkdtemp(join(tmpdir(), "floma-upload-test-"));
process.env.LOCAL_PRODUCT_IMAGE_DIR = imageDirectory;
const { default: app } = await import("../src/app");
const { db, pool } = await import("@workspace/db");
const { users } = await import("@workspace/db/schema");
const { default: bcrypt } = await import("bcryptjs");
const ownerEmail = "rememberfrxst@gmail.com",
  password = randomBytes(24).toString("hex");
await db
  .insert(users)
  .values({
    name: "Test owner",
    email: ownerEmail,
    passwordHash: await bcrypt.hash(password, 10),
    role: "admin",
  })
  .onConflictDoUpdate({
    target: users.email,
    set: { passwordHash: await bcrypt.hash(password, 10), role: "admin" },
  });
const server = app.listen(0, "127.0.0.1");
await new Promise<void>((r) => server.once("listening", r));
after(async () => {
  await new Promise<void>((resolve, reject) =>
    server.close((e) => (e ? reject(e) : resolve())),
  );
  await pool.end();
  await rm(imageDirectory, { recursive: true, force: true });
});
const base = `http://127.0.0.1:${(server.address() as any).port}/api`;
async function request(
  path: string,
  method = "GET",
  body?: unknown,
  token?: string,
  status = 200,
) {
  const res = await fetch(base + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const result = await res.json();
  assert.equal(
    res.status,
    status,
    `${method} ${path}: ${JSON.stringify(result)}`,
  );
  return result;
}
test("local catalogue images serve smaller WebP cards and preserve originals", async () => {
  const { accessToken } = await request("/auth/admin-login", "POST", {
    email: ownerEmail,
    password,
  });
  const original = await sharp({
    create: { width: 1600, height: 2000, channels: 3, background: "#C10015" },
  })
    .png()
    .toBuffer();
  const form = new FormData();
  form.set(
    "file",
    new Blob([new Uint8Array(original)], { type: "image/png" }),
    "product.png",
  );
  const uploaded = await fetch(base + "/uploads/local-product-image", {
    method: "POST",
    body: form,
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  assert.equal(uploaded.status, 201);
  const path = new URL((await uploaded.json()).url).pathname.replace(
    /^\/api/,
    "",
  );
  const fullSize = await fetch(base + path);
  assert.equal(fullSize.status, 200);
  assert.deepEqual(Buffer.from(await fullSize.arrayBuffer()), original);

  const thumbnail = await fetch(base + path + "?size=card");
  assert.equal(thumbnail.status, 200);
  assert.equal(thumbnail.headers.get("content-type"), "image/webp");
  const bytes = Buffer.from(await thumbnail.arrayBuffer());
  assert.ok(bytes.length < original.length);
  const { width, height } = await sharp(bytes).metadata();
  assert.deepEqual([width, height], [480, 600]);

  const legacy = `${randomUUID()}.png`;
  await writeFile(join(imageDirectory, legacy), original);
  const legacyThumbnail = await fetch(
    base + `/uploads/local-products/${legacy}?size=card`,
  );
  assert.equal(legacyThumbnail.status, 200);
  assert.deepEqual(Buffer.from(await legacyThumbnail.arrayBuffer()), original);
});

test("owner-only administration, catalog, campaign schedules and coupon checkout", async () => {
  const owner = await request("/auth/admin-login", "POST", {
    email: ownerEmail,
    password,
  });
  const token = owner.accessToken;
  await request("/admin/products", "GET", undefined, undefined, 401);
  const customer = await request("/auth/register", "POST", {
    email: `customer-${Date.now()}@example.com`,
    password: "Test-password-034",
    name: "Test customer",
    role: "admin",
  });
  assert.equal(customer.user.role, "customer");
  await request("/admin/products", "GET", undefined, customer.accessToken, 403);
  await request(
    "/auth/admin-login",
    "POST",
    { email: customer.user.email, password: "Test-password-034" },
    undefined,
    401,
  );
  await request(
    "/auth/register",
    "POST",
    { email: ownerEmail, password: "Test-password-034", name: "Impersonator" },
    undefined,
    403,
  );
  const otherEmail = `other-${Date.now()}@example.com`;
  await db.insert(users).values({
    name: "Other admin",
    email: otherEmail,
    passwordHash: await bcrypt.hash("Test-password-034", 10),
    role: "admin",
  });
  const other = await request("/auth/login", "POST", {
    email: otherEmail,
    password: "Test-password-034",
  });
  await request("/admin/dashboard", "GET", undefined, other.accessToken, 403);
  const suffix = Date.now().toString();
  const cat = await request(
    "/admin/categories",
    "POST",
    { name: "Test collection", slug: `test-${suffix}`, sortOrder: 2 },
    token,
    201,
  );
  const p = await request(
    "/admin/products",
    "POST",
    {
      name: "Test cotton shirt",
      price: 200,
      compareAtPrice: 300,
      stock: 4,
      categoryId: cat.id,
      images: ["https://example.com/one.jpg"],
      isFeatured: true,
    },
    token,
    201,
  );
  await request(
    "/admin/products",
    "POST",
    { name: "Invalid price", price: -5 },
    token,
    400,
  );
  await request(
    `/admin/products/${p.id}`,
    "PATCH",
    {
      price: 200,
      images: ["https://example.com/two.jpg"],
      specifications: { Material: "Cotton" },
    },
    token,
  );
  const detail = await request(`/products/${p.id}`);
  assert.equal(detail.images[0].url, "https://example.com/two.jpg");
  assert.equal(detail.specifications.Material, "Cotton");
  const live = await request(
    "/admin/banners",
    "POST",
    {
      title: "Live event",
      imageUrl: "https://example.com/banner.jpg",
      linkType: "category",
      linkValue: cat.slug,
    },
    token,
    201,
  );
  const future = await request(
    "/admin/banners",
    "POST",
    {
      title: "Future event",
      imageUrl: "https://example.com/future.jpg",
      startsAt: "2099-01-01T00:00:00Z",
    },
    token,
    201,
  );
  let banners = await request("/banners");
  assert.ok(banners.some((b: any) => b.id === live.id));
  assert.ok(!banners.some((b: any) => b.id === future.id));
  await request(
    `/admin/banners/${live.id}`,
    "PATCH",
    { isActive: false },
    token,
  );
  banners = await request("/banners");
  assert.ok(!banners.some((b: any) => b.id === live.id));
  await request(
    "/admin/banners",
    "POST",
    { imageUrl: "javascript:alert(1)" },
    token,
    400,
  );
  await request(
    "/admin/banners",
    "POST",
    {
      imageUrl: "https://example.com/b.jpg",
      startsAt: "2030-02-02",
      endsAt: "2029-01-01",
    },
    token,
    400,
  );
  await request(
    "/admin/coupons",
    "POST",
    { code: `BAD${suffix}`, discountType: "percentage", discountValue: 101 },
    token,
    400,
  );
  const coupon = await request(
    "/admin/coupons",
    "POST",
    {
      code: `SAVE${suffix}`,
      discountType: "fixed",
      discountValue: 50,
      minOrderValue: 100,
      usageLimit: 1,
    },
    token,
    201,
  );
  const settings = {
    storeName: "FLOMA",
    announcement: "Test announcement",
    supportEmail: ownerEmail,
    deliveryFee: 25,
    freeShippingThreshold: 499,
    downloadUrl: "",
  };
  await request("/admin/settings", "PUT", settings, token);
  assert.equal((await request("/storefront")).deliveryFee, 25);
  const userToken = customer.accessToken;
  await request(
    "/cart",
    "POST",
    { productId: p.id, quantity: 1 },
    userToken,
    201,
  );
  assert.equal(
    (
      await request(
        "/cart/apply-coupon",
        "POST",
        { code: coupon.code },
        userToken,
      )
    ).discount,
    50,
  );
  const address = await request(
    "/addresses",
    "POST",
    { line1: "Test address", city: "Delhi", state: "Delhi", pincode: "110001" },
    userToken,
    201,
  );
  const order = await request(
    "/orders",
    "POST",
    { addressId: address.id, paymentMethod: "cod", couponCode: coupon.code },
    userToken,
    201,
  );
  assert.equal(Number(order.total), 175);
  assert.equal(Number(order.discount), 50);
  assert.equal(Number(order.shippingFee), 25);
  assert.equal(order.paymentStatus, "pending");
  assert.equal((await request(`/products/${p.id}`)).stock, 3);
  await request(
    "/cart",
    "POST",
    { productId: p.id, quantity: 1 },
    userToken,
    201,
  );
  await request(
    "/orders",
    "POST",
    { addressId: address.id, paymentMethod: "cod", couponCode: coupon.code },
    userToken,
    400,
  );
  assert.equal(
    (await request(`/products/${p.id}`)).stock,
    3,
    "Rejected checkout must roll back inventory",
  );
  await request(
    `/admin/orders/${order.id}/status`,
    "PATCH",
    { status: "shipped" },
    token,
  );
  assert.equal(
    (await request(`/orders/${order.id}`, "GET", undefined, userToken)).status,
    "shipped",
  );
  await request(`/admin/products/${p.id}`, "DELETE", undefined, token);
  await request(`/products/${p.id}`, "GET", undefined, undefined, 404);
  assert.ok(
    (await request("/admin/audit-logs", "GET", undefined, token)).length >= 8,
  );
  assert.equal(
    (await request("/admin/audit-logs?limit=4", "GET", undefined, token))
      .length,
    4,
  );
  const orderSummaries = await request(
    "/admin/orders",
    "GET",
    undefined,
    token,
  );
  const dashboard = await request("/admin/dashboard", "GET", undefined, token);
  assert.equal(dashboard.totalOrders, orderSummaries.length);
  const paidCents = orderSummaries
    .filter(
      (summary: { paymentStatus: string }) => summary.paymentStatus === "paid",
    )
    .reduce(
      (cents: number, summary: { total: string }) =>
        cents + Math.round(Number(summary.total) * 100),
      0,
    );
  assert.equal(Math.round(dashboard.totalRevenue * 100), paidCents);
  const productOptions = await request(
    "/admin/product-options",
    "GET",
    undefined,
    token,
  );
  assert.deepEqual(
    productOptions.find((option: { id: string }) => option.id === p.id),
    {
      id: p.id,
      name: p.name,
    },
  );
  // Reference-style department navigation includes child-category products.
  const child = await request(
    "/admin/categories",
    "POST",
    { name: "Shirts", slug: `shirts-${suffix}`, parentId: cat.id },
    token,
    201,
  );
  const listedCategories = await request("/categories");
  assert.equal(
    listedCategories.find((c: any) => c.id === child.id).parentId,
    cat.id,
  );
  await request(
    `/admin/categories/${cat.id}`,
    "PATCH",
    { parentId: child.id },
    token,
    400,
  );
  const optionsProduct = await request(
    "/admin/products",
    "POST",
    {
      name: "Size test shirt",
      price: 100,
      stock: 0,
      categoryId: child.id,
      variants: [
        { name: "Size", value: "S", stock: 0, priceModifier: 0 },
        { name: "Size", value: "M", stock: 2, priceModifier: 20 },
      ],
    },
    token,
    201,
  );
  const optionDetail = await request(`/products/${optionsProduct.id}`),
    medium = optionDetail.variants.find((v: any) => v.value === "M");
  assert.equal(optionDetail.variants.length, 2);
  const departmentProducts = await request(
    `/products?category=${cat.slug}&inStock=true`,
  );
  assert.ok(
    departmentProducts.data.some((item: any) => item.id === optionsProduct.id),
  );
  await request("/cart", "DELETE", undefined, userToken);
  await request(
    "/cart",
    "POST",
    { productId: optionsProduct.id, variantId: medium.id, quantity: 2 },
    userToken,
    201,
  );
  const variantOrder = await request(
    "/orders",
    "POST",
    { addressId: address.id, paymentMethod: "cod" },
    userToken,
    201,
  );
  assert.equal(Number(variantOrder.total), 265);
  assert.equal(
    (await request(`/products/${optionsProduct.id}`)).variants.find(
      (v: any) => v.id === medium.id,
    ).stock,
    0,
  );
  await request(
    "/cart",
    "POST",
    { productId: optionsProduct.id, variantId: medium.id, quantity: 1 },
    userToken,
    400,
  );
  await request(
    `/admin/products/${optionsProduct.id}`,
    "PATCH",
    {
      variants: [
        {
          id: medium.id,
          name: "Size",
          value: "M",
          stock: 3,
          priceModifier: 20,
        },
      ],
    },
    token,
  );
  assert.equal(
    (await request(`/products/${optionsProduct.id}`)).variants.find(
      (v: any) => v.id === medium.id,
    ).stock,
    3,
  );
  await request(
    `/admin/products/${optionsProduct.id}`,
    "PATCH",
    {
      price: 250,
      variants: [
        {
          id: medium.id,
          name: "Size",
          value: "M",
          stock: -1,
          priceModifier: 0,
        },
      ],
    },
    token,
    400,
  );
  assert.equal(
    Number((await request(`/products/${optionsProduct.id}`)).price),
    100,
    "Invalid option edits roll back the parent product edit",
  );
  const profile = await request(
    "/auth/profile",
    "PATCH",
    {
      name: "Updated customer",
      phone: "9" + String(Date.now()).slice(-9),
      role: "admin",
    },
    userToken,
  );
  assert.equal(profile.name, "Updated customer");
  assert.equal(profile.role, "customer");
  assert.ok(!("passwordHash" in profile) && !("totpSecret" in profile));
  await request(
    "/admin/settings",
    "PUT",
    {
      ...settings,
      returnsHeadline: "Return assistance",
      returnsPolicy: "Contact customer care with your order number.",
    },
    token,
  );
  assert.equal(
    (await request("/storefront")).returnsHeadline,
    "Return assistance",
  );
  const futureCoupon = await request(
    "/admin/coupons",
    "POST",
    {
      code: `FUTURE${suffix}`,
      discountType: "percentage",
      discountValue: 20,
      validFrom: "2099-01-01",
    },
    token,
    201,
  );
  const publicOffers = await request("/storefront/offers");
  assert.ok(
    !publicOffers.some(
      (offer: any) => offer.id === futureCoupon.id || offer.id === coupon.id,
    ),
  );
});
