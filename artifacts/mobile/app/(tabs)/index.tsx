import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  View,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  useWindowDimensions,
} from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { Text } from "@/components/Text";
import { Icon } from "@/components/StoreIcon";
import { ProductGrid, LoadState, openBanner } from "@/components/ShopUI";
import { ProductFeed } from "@/components/ProductFeed";
import {
  StoreHeader,
  DepartmentTabs,
  STORE_HEADER_HEIGHT,
  COMPACT_TABS_HEIGHT,
} from "@/components/StoreHeader";
import { OfferTicket } from "@/components/OfferTicket";
import { HomeCollection } from "@/components/HomeCollection";
import { HomeFashionEdits } from "@/components/HomeFashionEdits";
import CampaignCarousel, {
  type CampaignSlide,
} from "@/components/CampaignCarousel";
import CategoryThumbnail from "@/components/CategoryThumbnail";
import StorefrontSkeleton from "@/components/StorefrontSkeleton";
import { ProductGridSkeleton } from "@/components/SkeletonLoader";
import ProductFiltersBar, { ProductFilters } from "@/components/ProductFilters";
import { useColors } from "@/hooks/useColors";
import { useDesktopWeb } from "@/hooks/useDesktopWeb";
import { useStorefront } from "@/hooks/useStorefront";
import { HomeRefreshScroll } from "@/components/HomeRefreshScroll";
import { useOffers } from "@/hooks/useOffers";
import { DesktopStoreFooter } from "@/components/DesktopStoreFooter";
import {
  api,
  ApiResponseError,
  ApiProduct,
  ApiCategory,
  ApiBanner,
  mapApiProduct,
} from "@/services/api";
import { formatPrice } from "@/constants/data";

const seasonalBanners: CampaignSlide[] = [
  {
    id: "floma-black-friday",
    title: "BLACK FRIDAY",
    subtitle: "Streetwear, denim & weekend deals.",
    imageUrl: "",
    artwork: require("../../assets/campaigns/black-friday.webp"),
    accent: "#E3FF63",
    linkType: "offers",
    isActive: true,
  },
  {
    id: "floma-winter",
    title: "WINTER SALE",
    subtitle: "Puffers, soft knits & cold-weather layers.",
    imageUrl: "",
    artwork: require("../../assets/campaigns/winter.webp"),
    accent: "#D6F1FF",
    linkType: "search",
    linkValue: "winter",
    isActive: true,
  },
];

function EditorialHeading({ title }: { title: string }) {
  const c = useColors();
  return (
    <View style={s.desktopDividerRow}>
      <View style={[s.desktopLine, { backgroundColor: c.goldLine }]} />
      <Text style={[s.desktopDiamond, { color: c.goldMuted }]}>✦</Text>
      <Text style={[s.desktopSectionTitle, { color: c.gold }]}>{title}</Text>
      <Text style={[s.desktopDiamond, { color: c.goldMuted }]}>✦</Text>
      <View style={[s.desktopLine, { backgroundColor: c.goldLine }]} />
    </View>
  );
}

function getProductThumb(p?: ApiProduct): string {
  if (!p) return "";
  return (
    p.images?.find((i) => i.isPrimary)?.url ||
    p.images?.[0]?.url ||
    (p as ApiProduct & { imageUrl?: string }).imageUrl ||
    ""
  );
}

function getPriceLabel(product: ApiProduct): string {
  const price = Number(product.price);
  const originalPrice = Number(product.compareAtPrice);
  const discount =
    originalPrice > price ? Math.round((1 - price / originalPrice) * 100) : 0;
  return discount > 0 ? `${discount}% off` : formatPrice(price);
}

async function retryCatalogue<T>(read: () => Promise<T>, signal: AbortSignal) {
  try {
    return await read();
  } catch (error) {
    if (
      signal.aborted ||
      (error instanceof ApiResponseError &&
        error.status < 500 &&
        error.status !== 408)
    )
      throw error;
    return read();
  }
}

export default function Home() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const desktop = useDesktopWeb();
  const store = useStorefront();
  const offers = useOffers();
  const queryClient = useQueryClient();
  const requestSequence = useRef(0);
  const request = useRef<AbortController | null>(null);
  const pendingPage = useRef<number | null>(null);
  const homeMetadata = useRef<{
    categories?: ApiCategory[];
    banners?: ApiBanner[];
  }>({});
  const catalogueTop = useRef(Infinity);
  const scrollOffset = useRef(0);
  const headerPhaseRef = useRef<"hero" | "browse" | "catalogue">("hero");
  const [headerPhase, setHeaderPhase] = useState(headerPhaseRef.current);

  const [cats, setCats] = useState<ApiCategory[]>([]);
  const [banners, setBanners] = useState<ApiBanner[]>([]);
  const [catalogue, setCatalogue] = useState<
    { product: ApiProduct; card: ReturnType<typeof mapApiProduct> }[]
  >([]);
  const [newest, setNewest] = useState<ApiProduct[]>([]);
  const [best, setBest] = useState<ApiProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [active, setActive] = useState("");
  const [filters, setFilters] = useState<ProductFilters>({ sort: "popular" });
  const [page, setPage] = useState(1);
  const [more, setMore] = useState(false);
  const [fetchingMore, setFetchingMore] = useState(false);
  const [pageError, setPageError] = useState(false);
  const [refreshError, setRefreshError] = useState(false);
  const [query, setQuery] = useState("");
  const [initialLoad, setInitialLoad] = useState(true);

  const params = useMemo(
    () => ({
      category: active,
      sort: filters.sort,
      ...(filters.minPrice !== undefined ? { minPrice: filters.minPrice } : {}),
      ...(filters.maxPrice !== undefined ? { maxPrice: filters.maxPrice } : {}),
      ...(filters.inStock ? { inStock: true } : {}),
    }),
    [active, filters.sort, filters.minPrice, filters.maxPrice, filters.inStock],
  );

  const load = useCallback(
    async (mode: "browse" | "refresh" = "browse") => {
      const refreshing = mode === "refresh";
      const sequence = ++requestSequence.current;
      request.current?.abort();
      const controller = new AbortController();
      request.current = controller;
      const { signal } = controller;
      pendingPage.current = null;
      setFetchingMore(false);
      setPageError(false);
      setRefreshError(false);
      setLoading(true);
      setError(false);
      const readCatalogue = () =>
        api.products.list({ ...params, limit: 20 }, signal, !refreshing);
      const catalogueRequest = refreshing
        ? retryCatalogue(readCatalogue, signal)
        : readCatalogue();
      const unfilteredPopular =
        params.sort === "popular" &&
        params.minPrice === undefined &&
        params.maxPrice === undefined &&
        !params.inStock;
      const freshSettings = refreshing
        ? Promise.allSettled([
            queryClient.fetchQuery({
              queryKey: ["storefront"],
              queryFn: () => api.storefront.get(false),
              staleTime: 0,
            }),
            queryClient.fetchQuery({
              queryKey: ["offers"],
              queryFn: () => api.storefront.offers(false),
              staleTime: 0,
            }),
          ])
        : undefined;
      const [catalogueUpdate, categories, banners, arrivals, bestSellers] =
        await Promise.allSettled([
          catalogueRequest,
          !refreshing && homeMetadata.current.categories
            ? Promise.resolve(homeMetadata.current.categories)
            : api.categories.list(!refreshing, signal),
          !refreshing && homeMetadata.current.banners
            ? Promise.resolve(homeMetadata.current.banners)
            : api.banners.list(!refreshing, signal),
          api.products.list(
            { category: active, sort: "newest", limit: 8 },
            signal,
            !refreshing,
          ),
          unfilteredPopular
            ? catalogueRequest
            : api.products.list(
                { category: active, sort: "popular", limit: 12 },
                signal,
                !refreshing,
              ),
          freshSettings,
        ]);

      if (signal.aborted || sequence !== requestSequence.current) return;
      if (catalogueUpdate.status === "fulfilled") {
        const p = catalogueUpdate.value;
        setCatalogue(
          p.data.map((product) => ({ product, card: mapApiProduct(product) })),
        );
        setPage(1);
        setMore(p.hasMore ?? p.data.length === 20);
      } else if (refreshing) {
        setRefreshError(true);
      } else {
        setError(true);
      }
      if (categories.status === "fulfilled") {
        homeMetadata.current.categories = categories.value;
        setCats(categories.value);
      }
      if (banners.status === "fulfilled") {
        homeMetadata.current.banners = banners.value;
        setBanners(banners.value);
      }
      if (arrivals.status === "fulfilled") setNewest(arrivals.value.data);
      if (bestSellers.status === "fulfilled")
        setBest(bestSellers.value.data.slice(0, 12));
      setLoading(false);
      setInitialLoad(false);
    },
    [params, active, queryClient],
  );
  const refresh = useCallback(() => load("refresh"), [load]);

  useEffect(() => {
    void load();
    return () => {
      requestSequence.current++;
      request.current?.abort();
    };
  }, [load]);

  const shopNewArrivals = useCallback(() => {
    router.push({
      pathname: "/products",
      params: { sort: "newest", title: "New Arrivals", category: active },
    });
  }, [active]);

  const shopBestSellers = useCallback(() => {
    router.push({
      pathname: "/products",
      params: { sort: "popular", title: "Best Sellers", category: active },
    });
  }, [active]);

  const loadMore = async () => {
    const sequence = requestSequence.current;
    if (pendingPage.current !== null || loading || !more) return;
    pendingPage.current = sequence;
    setFetchingMore(true);
    setPageError(false);
    try {
      const result = await api.products.list({
        ...params,
        page: page + 1,
        limit: 20,
      });
      if (sequence !== requestSequence.current) return;
      const next = result.data.map((product) => ({
        product,
        card: mapApiProduct(product),
      }));
      setCatalogue((current) => {
        const seen = new Set(current.map(({ product }) => product.id));
        return current.concat(
          next.filter(({ product }) => !seen.has(product.id)),
        );
      });
      setPage((p) => p + 1);
      setMore(result.hasMore ?? result.data.length === 20);
    } catch {
      if (sequence === requestSequence.current) setPageError(true);
    } finally {
      if (pendingPage.current === sequence) {
        pendingPage.current = null;
        setFetchingMore(false);
      }
    }
  };

  const roots = cats.filter(
    (cat) =>
      !cat.parentId || !cats.some((parent) => parent.id === cat.parentId),
  );
  const tiles = active ? cats.filter((cat) => cat.parentId === active) : roots;
  const displayTiles = tiles.length
    ? tiles
    : roots.filter((cat) => cat.id === active);
  const browse = (sort: string, title: string, category = "") =>
    router.push({ pathname: "/products", params: { sort, title, category } });

  const products = useMemo(
    () => catalogue.map(({ product }) => product),
    [catalogue],
  );
  const gridProducts = useMemo(
    () => catalogue.map(({ card }) => card),
    [catalogue],
  );
  const allLoaded = useMemo(
    () => [
      ...new Map(
        [...products, ...best, ...newest].map((p) => [p.id, p]),
      ).values(),
    ],
    [products, best, newest],
  );
  const featured = useMemo(
    () => allLoaded.filter((p) => p.isFeatured),
    [allLoaded],
  );
  const heroHeight = desktop
    ? Math.min(480, Math.max(360, width * 0.34))
    : Math.min(330, Math.max(180, width * 0.51));

  const updateHeaderPhase = (offset: number) => {
    const next =
      offset >= catalogueTop.current
        ? "catalogue"
        : offset >= heroHeight * 0.6
          ? "browse"
          : "hero";
    if (headerPhaseRef.current !== next) {
      headerPhaseRef.current = next;
      setHeaderPhase(next);
    }
  };

  if (initialLoad) {
    return <StorefrontSkeleton desktop={desktop} heroHeight={heroHeight} />;
  }

  if (desktop) {
    const primaryOffer = offers[0];
    const findCategory = (slug: string) =>
      roots.find((category) => category.slug === slug);
    const men = findCategory("men");
    const women = findCategory("women");
    const footwear = findCategory("footwear");
    const accessories = findCategory("accessories");

    const productsIn = (...categories: (ApiCategory | undefined)[]) => {
      const ids = new Set(
        categories.flatMap((category) => (category ? [category.id] : [])),
      );
      const pending = [...ids];
      for (const id of pending) {
        for (const category of cats) {
          if (category.parentId === id && !ids.has(category.id)) {
            ids.add(category.id);
            pending.push(category.id);
          }
        }
      }
      return allLoaded.filter((product) =>
        ids.has(product.category?.id ?? product.categoryId ?? ""),
      );
    };
    const trends = [
      ...new Map(
        [...featured, ...best, ...products].map((product) => [
          product.id,
          product,
        ]),
      ).values(),
    ];
    const campaignWidth = Math.min(width - 48, 1320);

    const splitFeature = (
      heading: string,
      image: string,
      title: string,
      onPress: () => void,
      description?: string,
      reverse = false,
    ) => (
      <View style={s.desktopSection}>
        <EditorialHeading title={heading} />
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={`Shop ${title}`}
          onPress={onPress}
          style={[s.desktopFeature, reverse && s.desktopFeatureReverse]}
        >
          <Image
            source={image || undefined}
            style={s.desktopFeatureImage}
            contentFit="cover"
          />
          <View style={s.desktopFeatureCopy}>
            <Text style={s.desktopFeatureTitle} numberOfLines={2}>
              {title}
            </Text>
            {description && (
              <Text style={s.desktopFeatureDescription} numberOfLines={3}>
                {description}
              </Text>
            )}
            <Text style={s.desktopFeatureCta}>Shop the edit ›</Text>
          </View>
        </TouchableOpacity>
      </View>
    );

    const productRow = (title: string, items: ApiProduct[], columns = 5) =>
      items.length > 0 && (
        <View style={s.desktopSection}>
          <EditorialHeading title={title} />
          <View style={s.desktopEditorialRow}>
            {items.slice(0, columns).map((product) => (
              <TouchableOpacity
                key={product.id}
                accessibilityRole="button"
                accessibilityLabel={`View ${product.name}`}
                onPress={() => router.push(`/product/${product.id}`)}
                style={[
                  s.desktopEditorialCard,
                  { maxWidth: columns === 4 ? "25%" : "20%" },
                ]}
              >
                <View style={s.desktopEditorialPhoto}>
                  <Image
                    source={getProductThumb(product) || undefined}
                    style={StyleSheet.absoluteFill}
                    contentFit="cover"
                  />
                  <LinearGradient
                    colors={["transparent", "rgba(22,15,17,0.9)"]}
                    style={s.desktopEditorialScrim}
                  />
                  <Text style={s.desktopPriceBadge}>
                    {getPriceLabel(product)}
                  </Text>
                </View>
                <View style={s.desktopEditorialCaption}>
                  <Text style={s.desktopEditorialBrand} numberOfLines={1}>
                    {product.brand || store.storeName}
                  </Text>
                  <Text style={s.desktopEditorialName} numberOfLines={1}>
                    {product.name}
                  </Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      );

    return (
      <View
        testID="home-screen"
        style={{ flex: 1, backgroundColor: c.background }}
      >
        <StoreHeader
          query={query}
          onChangeQuery={setQuery}
          onSearch={(q) =>
            router.push({ pathname: "/products", params: { q } })
          }
        />

        <ScrollView
          style={{ flex: 1, zIndex: 1 }}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 0 }}
        >
          <TouchableOpacity
            accessibilityRole="button"
            onPress={() => router.push("/offers")}
            style={s.desktopOfferStrip}
          >
            <Text style={s.desktopOfferText}>
              {primaryOffer
                ? `${
                    primaryOffer.discountType === "percentage"
                      ? `${Number(primaryOffer.discountValue)}%`
                      : formatPrice(Number(primaryOffer.discountValue))
                  } off with ${primaryOffer.code}`
                : "Explore store offers"}
            </Text>
            {primaryOffer && Number(primaryOffer.minOrderValue) > 0 && (
              <Text style={s.desktopOfferDetails}>
                Orders from {formatPrice(Number(primaryOffer.minOrderValue))}
              </Text>
            )}
            <Text style={s.desktopOfferLink}>View offers ›</Text>
          </TouchableOpacity>

          <View style={s.desktopContainer}>
            {banners.length > 0 && (
              <View style={s.desktopHeroFrame}>
                <CampaignCarousel
                  banners={banners}
                  height={heroHeight}
                  desktop
                  slideWidth={campaignWidth}
                />
              </View>
            )}
            <View style={[s.desktopBenefits, { borderColor: c.border }]}>
              <Text style={[s.desktopBenefitText, { color: c.foreground }]}>
                Free shipping from {formatPrice(store.freeShippingThreshold)}
              </Text>
              <Text style={[s.desktopBenefitText, { color: c.foreground }]}>
                {store.returnsHeadline}
              </Text>
            </View>
            {banners[1] &&
              splitFeature(
                "In the spotlight",
                banners[1].imageUrl,
                banners[1].title || "Featured collection",
                () => openBanner(banners[1]),
                banners[1].subtitle,
              )}
            {banners[2] &&
              splitFeature(
                "The season edit",
                banners[2].imageUrl,
                banners[2].title || "New season collection",
                () => openBanner(banners[2]),
                banners[2].subtitle,
                true,
              )}
            {productRow("Trending on FLOMA", trends, 4)}
            {men &&
              splitFeature(
                "Menswear",
                men.imageUrl || getProductThumb(productsIn(men)[0]),
                men.name,
                () => browse("popular", men.name, men.slug),
              )}
            {women &&
              splitFeature(
                "Womenswear",
                women.imageUrl || getProductThumb(productsIn(women)[0]),
                women.name,
                () => browse("popular", women.name, women.slug),
                undefined,
                true,
              )}
            {productRow("Clothing picks", productsIn(men, women))}
            {productRow(
              "Footwear & accessories",
              productsIn(footwear, accessories),
            )}

            {/* 7. EXPLORE THE FULL COLLECTION — Interactive Filtered Grid */}
            <View style={s.desktopSection}>
              <EditorialHeading title="SHOP THE COLLECTION" />
              <View style={[s.desktopCatalogHeader, { borderColor: c.border }]}>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={s.desktopDeptPills}
                >
                  {[{ id: "", name: "All Styles" }, ...roots].map((cat) => {
                    const isActive = active === cat.id;
                    return (
                      <TouchableOpacity
                        key={cat.id || "all"}
                        onPress={() => setActive(cat.id)}
                        style={[
                          s.desktopDeptTab,
                          {
                            borderBottomColor: isActive
                              ? c.navy
                              : "transparent",
                          },
                        ]}
                      >
                        <Text
                          style={[
                            s.desktopDeptTabText,
                            {
                              color: isActive ? c.navy : c.mutedForeground,
                              fontFamily: isActive
                                ? "GoogleSans_700Bold"
                                : "GoogleSans_500Medium",
                            },
                          ]}
                        >
                          {cat.name.toUpperCase()}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
                <View style={s.desktopFilterWrap}>
                  <ProductFiltersBar value={filters} onChange={setFilters} />
                </View>
              </View>

              <View style={{ paddingTop: 22 }}>
                {loading || error ? (
                  <LoadState
                    loading={loading}
                    error={error ? "load" : null}
                    retry={error ? load : undefined}
                  />
                ) : products.length ? (
                  <ProductGrid
                    products={products.map(mapApiProduct)}
                    columns={width >= 1400 ? 4 : 3}
                    desktop
                  />
                ) : (
                  <LoadState empty="No products match these filters" />
                )}

                {more && !error && (
                  <TouchableOpacity
                    onPress={loadMore}
                    disabled={fetchingMore}
                    style={[s.desktopLoadMore, { borderColor: c.navy }]}
                  >
                    <Text style={[s.desktopLoadMoreText, { color: c.navy }]}>
                      {fetchingMore ? "LOADING STYLES…" : "LOAD MORE STYLES"}
                    </Text>
                  </TouchableOpacity>
                )}

                {roots.length > 0 && (
                  <View style={s.desktopViewAllRow}>
                    <TouchableOpacity
                      onPress={() => router.push("/products")}
                      style={[s.desktopViewAllBtn, { backgroundColor: c.navy }]}
                    >
                      <Text style={s.desktopViewAllText}>
                        BROWSE FULL CATALOGUE ›
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            </View>
          </View>

          <DesktopStoreFooter />
        </ScrollView>
      </View>
    );
  }

  const tileSize = Math.min(92, (width - 52) / 5);
  const offer =
    offers.find(
      (o) => o.discountType === "percentage" && Number(o.discountValue) === 25,
    ) ?? offers[0];
  const savings =
    offer?.discountType === "percentage"
      ? `${Number(offer.discountValue)}%`
      : formatPrice(Number(offer?.discountValue ?? 0));
  const departments = [
    { id: "", name: "All" },
    ...["women", "men"].flatMap((slug) => {
      const department = roots.find((cat) => cat.slug === slug);
      return department ? [{ id: department.id, name: department.name }] : [];
    }),
    { id: "__offers", name: "Offers" },
    { id: "__fandom", name: "Fandom" },
    { id: "__trending", name: "Trending" },
  ];
  const solidHeader = headerPhase !== "hero";
  const pinnedFilters = headerPhase === "catalogue";
  const mobileHeader = (
    <View
      testID="home-mobile-header"
      style={[s.mobileHeader, solidHeader && { backgroundColor: c.card }]}
    >
      <StoreHeader
        largerSearchButton
        inverse={!solidHeader}
        query={query}
        onChangeQuery={setQuery}
        onSearch={(q) => router.push({ pathname: "/products", params: { q } })}
      />
      <View testID="home-mobile-tabs">
        <DepartmentTabs
          inverse={!solidHeader}
          compact
          tabs={departments}
          active={active}
          onChange={(id) => {
            if (id === "__offers") router.push("/offers");
            else if (id === "__trending") browse("popular", "Trending");
            else if (id === "__fandom") {
              const fandom = cats.find((cat) => cat.slug === "fandom");
              if (fandom) browse("popular", "Fandom", fandom.slug);
              else
                router.push({
                  pathname: "/products",
                  params: { title: "Fandom", edit: "fandom" },
                });
            } else setActive(id);
          }}
        />
      </View>
      {pinnedFilters && (
        <View testID="home-sticky-filters">
          <ProductFiltersBar value={filters} onChange={setFilters} />
        </View>
      )}
    </View>
  );
  const mobileIntro = (
    <View>
      <View style={{ marginTop: -(STORE_HEADER_HEIGHT + COMPACT_TABS_HEIGHT) }}>
        <CampaignCarousel
          banners={[...seasonalBanners, ...banners]}
          height={heroHeight + STORE_HEADER_HEIGHT + COMPACT_TABS_HEIGHT}
          headerSpace={STORE_HEADER_HEIGHT + COMPACT_TABS_HEIGHT}
        />
      </View>
      {refreshError && (
        <TouchableOpacity
          accessibilityRole="button"
          onPress={refresh}
          style={s.refreshNotice}
        >
          <Text
            accessibilityLiveRegion="polite"
            style={{ color: c.mutedForeground }}
          >
            Showing saved products. Tap to try loading the latest styles.
          </Text>
        </TouchableOpacity>
      )}
      <OfferTicket
        title={offer ? `GET ${savings} OFF` : "SHOP OFFERS"}
        code={offer?.code}
        onPress={() => router.push("/offers")}
      />
      {!active ? (
        <HomeFashionEdits />
      ) : (
        displayTiles.length > 0 && (
          <View style={s.mobileSection}>
            <Text style={[s.mobileTitle, { color: c.foreground }]}>
              Shop {roots.find((cat) => cat.id === active)?.name}
            </Text>
            <View style={s.categoryGrid}>
              {displayTiles.slice(0, 15).map((cat) => (
                <TouchableOpacity
                  key={cat.id}
                  accessibilityRole="button"
                  accessibilityLabel={`Shop ${cat.name}`}
                  onPress={() => browse("popular", cat.name, cat.slug)}
                  style={s.categoryTile}
                >
                  <CategoryThumbnail
                    category={cat}
                    size={tileSize}
                    radius={tileSize / 2}
                  />
                  <Text
                    numberOfLines={2}
                    style={[s.categoryLabel, { color: c.foreground }]}
                  >
                    {cat.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )
      )}
      <View style={[s.benefits, { backgroundColor: c.secondary }]}>
        <TouchableOpacity
          accessibilityRole="button"
          onPress={() =>
            router.push({
              pathname: "/help",
              params: { section: "shipping" },
            })
          }
          style={s.benefit}
        >
          <Icon name="car-outline" size={19} color={c.foreground} />
          <Text style={[s.benefitText, { color: c.foreground }]}>
            Free shipping from {formatPrice(store.freeShippingThreshold)}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          accessibilityRole="button"
          onPress={() =>
            router.push({ pathname: "/help", params: { section: "returns" } })
          }
          style={s.benefit}
        >
          <Icon
            name="return-down-back-outline"
            size={19}
            color={c.foreground}
          />
          <Text style={[s.benefitText, { color: c.foreground }]}>
            {store.returnsHeadline}
          </Text>
        </TouchableOpacity>
      </View>

      <HomeCollection
        title="New Arrivals"
        products={newest}
        background={require("../../assets/collections/floral.webp")}
        size={width}
        portraitCarousel
        onShopAll={shopNewArrivals}
      />
      <HomeCollection
        title="Best Sellers"
        products={best}
        background={require("../../assets/collections/starlight.webp")}
        size={width}
        onShopAll={shopBestSellers}
      />

      {banners.length > 1 && (
        <CampaignCarousel
          banners={[seasonalBanners[1], ...banners.slice(1)]}
          height={Math.max(170, width * 0.42)}
        />
      )}
      {featured.length > 0 && (
        <View style={s.mobileSection}>
          <Text style={[s.mobileTitle, { color: c.foreground }]}>
            Featured picks
          </Text>
          <ProductGrid products={featured.slice(0, 2).map(mapApiProduct)} />
        </View>
      )}

      <View
        testID="home-catalogue-heading"
        onLayout={(event) => {
          catalogueTop.current = event.nativeEvent.layout.y;
          updateHeaderPhase(scrollOffset.current);
        }}
        style={[
          s.catalogueHeader,
          { backgroundColor: c.card, borderColor: c.border },
        ]}
      >
        <Text
          style={[
            s.mobileTitle,
            { color: c.foreground, paddingHorizontal: 12 },
          ]}
        >
          Recommended for you
        </Text>
        {!pinnedFilters && (
          <ProductFiltersBar value={filters} onChange={setFilters} />
        )}
      </View>
    </View>
  );
  const mobileFooter = (
    <View style={s.mobileSection}>
      {(loading && !products.length) || error ? (
        <LoadState
          loading={loading}
          error={error ? "load" : null}
          retry={error ? load : undefined}
        />
      ) : !products.length ? (
        <LoadState empty="No products match these filters" />
      ) : null}
      {fetchingMore && <ProductGridSkeleton rows={1} />}
      {more && !loading && !error && (
        <TouchableOpacity
          accessibilityRole="button"
          onPress={loadMore}
          disabled={fetchingMore}
          style={s.mobileLoadMore}
        >
          <Text style={{ fontSize: 13, color: c.foreground }}>
            {fetchingMore
              ? "Loading…"
              : pageError
                ? "Retry loading more"
                : "Load more products"}
          </Text>
        </TouchableOpacity>
      )}
    </View>
  );

  return (
    <View
      style={{ flex: 1, backgroundColor: c.background, paddingTop: insets.top }}
    >
      <HomeRefreshScroll
        onRefresh={refresh}
        renderFeed={(scrollProps) => (
          <ProductFeed
            scrollProps={{
              ...scrollProps,
              onScroll: (event) => {
                scrollProps.onScroll?.(event);
                scrollOffset.current = event.nativeEvent.contentOffset.y;
                updateHeaderPhase(scrollOffset.current);
              },
            }}
            stickyHeader
            contentContainerStyle={s.feedContent}
            rowStyle={s.feedRow}
            products={error ? [] : gridProducts}
            header={mobileHeader}
            intro={mobileIntro}
            footer={mobileFooter}
          />
        )}
      />
    </View>
  );
}

const s = StyleSheet.create({
  feedContent: { paddingBottom: 24 },
  refreshNotice: { paddingHorizontal: 12, paddingVertical: 10 },
  feedRow: { paddingHorizontal: 12, paddingBottom: 8 },
  desktopContainer: {
    width: "100%",
    maxWidth: 1368,
    alignSelf: "center",
    paddingHorizontal: 24,
    paddingBottom: 32,
  },
  desktopOfferStrip: {
    backgroundColor: "#522136",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 20,
    paddingVertical: 13,
    paddingHorizontal: 20,
  },
  desktopOfferText: {
    color: "#FFF3D6",
    fontSize: 16,
    fontFamily: "GoogleSans_700Bold",
  },
  desktopOfferDetails: { color: "#F4D9E1", fontSize: 13 },
  desktopOfferLink: {
    color: "#FFFFFF",
    fontSize: 13,
    textDecorationLine: "underline",
  },
  desktopHeroFrame: { marginTop: 18, borderRadius: 18, overflow: "hidden" },
  desktopBenefits: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 40,
    paddingVertical: 14,
    marginTop: 12,
    borderBottomWidth: 1,
  },
  desktopBenefitText: { fontSize: 13, fontFamily: "GoogleSans_600SemiBold" },
  desktopSection: { marginTop: 34 },
  desktopDividerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 16,
    marginBottom: 17,
  },
  desktopLine: { flex: 1, height: 1, maxWidth: 140 },
  desktopDiamond: { fontSize: 12 },
  desktopSectionTitle: {
    fontSize: 26,
    letterSpacing: -0.3,
    fontFamily: "GoogleSans_700Bold",
    textAlign: "center",
  },
  desktopFeature: {
    alignSelf: "center",
    width: "88%",
    minHeight: 248,
    aspectRatio: 3.45,
    flexDirection: "row",
    borderRadius: 16,
    overflow: "hidden",
    backgroundColor: "#F3E7DB",
  },
  desktopFeatureReverse: { flexDirection: "row-reverse" },
  desktopFeatureImage: { flex: 3, backgroundColor: "#CDBDAF" },
  desktopFeatureCopy: {
    flex: 2,
    padding: 24,
    gap: 10,
    alignItems: "flex-start",
    justifyContent: "center",
  },
  desktopFeatureTitle: {
    color: "#392534",
    fontSize: 29,
    fontFamily: "GoogleSans_700Bold",
  },
  desktopFeatureDescription: { color: "#5F4654", fontSize: 14, lineHeight: 20 },
  desktopFeatureCta: {
    color: "#522136",
    fontSize: 14,
    fontFamily: "GoogleSans_700Bold",
    marginTop: 6,
  },
  desktopEditorialRow: { flexDirection: "row", gap: 14 },
  desktopEditorialCard: {
    flex: 1,
    minWidth: 0,
    padding: 2,
    borderWidth: 1,
    borderColor: "#BD8B37",
    borderRadius: 15,
    overflow: "hidden",
    backgroundColor: "#E8C990",
  },
  desktopEditorialPhoto: {
    aspectRatio: 0.86,
    overflow: "hidden",
    borderTopLeftRadius: 11,
    borderTopRightRadius: 11,
    backgroundColor: "#D7C7B5",
    justifyContent: "flex-end",
    alignItems: "flex-start",
    padding: 12,
  },
  desktopEditorialScrim: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    height: "44%",
  },
  desktopPriceBadge: {
    color: "#FFF4DA",
    backgroundColor: "#402434",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 5,
    fontSize: 17,
    fontFamily: "GoogleSans_700Bold",
  },
  desktopEditorialCaption: {
    backgroundColor: "#FAECCE",
    paddingHorizontal: 12,
    paddingVertical: 9,
    gap: 2,
    borderBottomLeftRadius: 11,
    borderBottomRightRadius: 11,
  },
  desktopEditorialBrand: {
    color: "#402434",
    fontSize: 13,
    fontFamily: "GoogleSans_700Bold",
  },
  desktopEditorialName: { color: "#563C43", fontSize: 12 },
  desktopCatalogHeader: {
    borderTopWidth: 1,
    borderBottomWidth: 1,
    backgroundColor: "#FAFAFA",
  },
  desktopDeptPills: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    gap: 22,
  },
  desktopDeptTab: {
    paddingVertical: 14,
    borderBottomWidth: 3,
  },
  desktopDeptTabText: {
    fontSize: 12,
    letterSpacing: 0.7,
  },
  desktopFilterWrap: {
    borderTopWidth: 1,
    borderTopColor: "#ECEEEF",
  },
  desktopLoadMore: {
    marginTop: 28,
    alignSelf: "center",
    borderWidth: 1.5,
    paddingHorizontal: 30,
    paddingVertical: 11,
  },
  desktopLoadMoreText: {
    fontSize: 12,
    letterSpacing: 1,
    fontFamily: "GoogleSans_700Bold",
  },
  desktopViewAllRow: {
    marginTop: 18,
    alignItems: "center",
  },
  desktopViewAllBtn: {
    paddingHorizontal: 26,
    paddingVertical: 12,
  },
  desktopViewAllText: {
    color: "#FFFFFF",
    fontSize: 11.5,
    letterSpacing: 1.1,
    fontFamily: "GoogleSans_700Bold",
  },

  mobileHeader: { backgroundColor: "transparent" },
  mobileSection: { padding: 12, gap: 12 },
  mobileTitle: {
    fontSize: 21,
    fontFamily: "GoogleSans_700Bold",
    letterSpacing: -0.45,
  },
  categoryGrid: { flexDirection: "row", flexWrap: "wrap", rowGap: 12 },
  categoryTile: {
    width: "20%",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 2,
  },
  categoryLabel: {
    textAlign: "center",
    fontSize: 11,
    fontFamily: "GoogleSans_500Medium",
  },
  benefits: {
    flexDirection: "row",
    gap: 12,
    marginHorizontal: 12,
    marginBottom: 12,
    padding: 12,
  },
  benefit: { flex: 1, flexDirection: "row", alignItems: "center", gap: 8 },
  benefitText: { flex: 1, fontSize: 11, fontFamily: "GoogleSans_600SemiBold" },
  catalogueHeader: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 14,
    gap: 8,
    alignItems: "stretch",
  },
  mobileLoadMore: { padding: 18, alignItems: "center" },
});
