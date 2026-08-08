const port = Number(process.env.PORT ?? 4174)
const root = import.meta.dir

const files: Record<string, { path: string; type: string }> = {
  "/": { path: "index.html", type: "text/html; charset=utf-8" },
  "/index.html": { path: "index.html", type: "text/html; charset=utf-8" },
  "/styles.css": { path: "styles.css", type: "text/css; charset=utf-8" },
  "/app.js": { path: "app.js", type: "text/javascript; charset=utf-8" },
}

Bun.serve({
  port,
  fetch(request) {
    const pathname = new URL(request.url).pathname
    const file = files[pathname]

    if (!file) return new Response("Not found", { status: 404 })

    return new Response(Bun.file(`${root}/${file.path}`), {
      headers: {
        "Cache-Control": "no-store",
        "Content-Type": file.type,
      },
    })
  },
})

console.log(`Integration permissions prototype: http://localhost:${port}/?variant=A&scenario=first-run`)

