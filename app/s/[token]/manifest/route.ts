/** Home screen settings for a share link: opens straight to that ledger. */
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;
  if (!/^[A-Za-z0-9_-]{32,64}$/.test(token))
    return new Response("Not found", { status: 404 });
  const start = `/s/${token}`;
  return Response.json(
    {
      name: "Splitter",
      short_name: "Splitter",
      start_url: start,
      scope: start,
      display: "standalone",
      background_color: "#f4f4f6",
      theme_color: "#15803d",
      icons: [
        { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
        { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      ],
    },
    {
      headers: {
        "Content-Type": "application/manifest+json",
        "Cache-Control": "private, no-store",
        "X-Robots-Tag": "noindex",
      },
    },
  );
}
