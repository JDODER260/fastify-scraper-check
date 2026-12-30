import Fastify from "fastify";
import { scraperCheck } from "fastify-scraper-check";
const app = Fastify();
await app.register(scraperCheck, { siteKey: "a", signedIn: async (request) => request.url === "/" });
app.get("/feed", { config: { scraperCheck: false } }, async () => app.scraperCheck.settings.siteKey);
