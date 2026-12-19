import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  useLocation,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { AuthProvider } from "@/components/auth-provider";
import { SiteFooter, SiteHeader } from "@/components/site-header";
import { Toaster } from "@/components/ui/sonner";
import { getSiteSettings } from "@/lib/site-settings.functions";
import { assetUrl } from "@/lib/site-settings";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  staticData: { sitemap: false },
  // Logo and background pictures chosen by the admin; reloaded after the admin saves.
  loader: () => getSiteSettings(),
  staleTime: 60_000,
  head: ({ loaderData }) => ({
    // Replace these placeholders with the app's name and description when first building the app.
    // Each content route, / included, must still set its own head(). Never add og:image or
    // twitter:image here: every page without its own would inherit the root's preview image.
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Ibn Taymiyyah | ابن تيمية — Source-Based Research" },
      {
        name: "description",
        content:
          "Explore Islamic knowledge through the writings of Ibn Taymiyyah: source-based answers with exact Arabic quotations, volume and page references.",
      },
      { property: "og:title", content: "Ibn Taymiyyah | ابن تيمية — Source-Based Research" },
      {
        property: "og:description",
        content:
          "Source-based answers with exact Arabic quotations and page references from the books of Ibn Taymiyyah.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      // Google Search Console ownership check for the published site.
      {
        name: "google-site-verification",
        content: "RkNufcIHdJaKjb5pEouP9QU2J3f8vHpn1FE2jRzMhlI",
      },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      loaderData?.logo
        ? { rel: "icon", href: assetUrl(loaderData.logo) }
        : { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Amiri:ital,wght@0,400;0,700;1,400&family=Cormorant+Garamond:wght@500;600;700&family=Noto+Naskh+Arabic:wght@400;600&family=Noto+Nastaliq+Urdu:wght@400;600&family=Noto+Sans+Devanagari:wght@400;600&family=Source+Sans+3:wght@400;500;600;700&display=swap",
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
        {/* Second Google ownership tag: head() keeps only one meta per name, so it is written here. */}
        <meta
          name="google-site-verification"
          content="TO5kXT8d9YNsOQqPvw-ZNU0rkD0s660531zF6ZIaq9A"
        />
        <meta
          name="google-site-verification"
          content="oXwn9SvvtK6yCXQcrwrVvZxF-cErrpuRwUKy1OGoSKg"
        />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const settings = Route.useLoaderData();
  const pathname = useLocation({ select: (l) => l.pathname });
  // Over an uploaded page picture, every page except the homepage (which has its own panels)
  // sits on a light panel so its text stays readable.
  const onPanel = !!settings.pageBackground && pathname !== "/";

  return (
    <QueryClientProvider client={queryClient}>
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      <AuthProvider>
        <div
          className="flex min-h-screen flex-col bg-cover bg-fixed bg-center"
          style={
            settings.pageBackground
              ? { backgroundImage: `url("${assetUrl(settings.pageBackground)}")` }
              : undefined
          }
        >
          <SiteHeader logo={settings.logo} />
          <main className="flex-1">
            {onPanel ? (
              <div className="px-2 py-4 sm:px-4 sm:py-6">
                <div className="mx-auto max-w-6xl rounded-xl bg-background/90 shadow-soft">
                  <Outlet />
                </div>
              </div>
            ) : (
              <Outlet />
            )}
          </main>
          <SiteFooter />
        </div>
        <Toaster position="top-center" />
      </AuthProvider>
    </QueryClientProvider>
  );
}
