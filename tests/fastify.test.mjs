import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { describe, test } from "node:test";

import helmet from "@fastify/helmet";
import files from "@fastify/static";
import fastify5 from "fastify";
import fastify4 from "fastify4";

import { scraperCheck } from "fastify-scraper-check";
import { CLOUD, common, get, HOME, make, pass, testSettings } from "./common.mjs";

const listen = async (app) => ({ url: await app.listen({ port: 0, host: "127.0.0.1" }), close: () => app.close() });

function pages(app) {
  app.get("/item/:n", async () => "the page");
  app.get("/api/thing", async () => "the page");
  app.post("/item/:n", async () => "posted");
  return app;
}

for (const [name, fastify] of [["Fastify 5", fastify5], ["Fastify 4", fastify4]]) {
  describe(name, () => {
    common(scraperCheck, async (check, { policy }) => {
      const app = fastify();
      if (policy && fastify === fastify5) await app.register(helmet, { contentSecurityPolicy: { useDefaults: false, directives: { defaultSrc: ["'self'"] } } });
      else if (policy) app.addHook("onRequest", async (request, reply) => void reply.header("Content-Security-Policy", policy));
      await app.register(scraperCheck, { check });
      return listen(pages(app));
    });

    test("a sign-in, a proxy, a path of its own, and a route for programs", async (t) => {
      const app = fastify({ trustProxy: "loopback" });
      app.addHook("onRequest", async (request) => {
        if (request.headers.authorization) request.isAuthenticated = () => true;
      });
      await app.register(scraperCheck, await testSettings({ addressHeader: "" }));
      await app.register(async (shop) => void pages(shop), { prefix: "/shop" });
      app.get("/feed", { config: { scraperCheck: false } }, async () => "feed");
      const site = await listen(app);
      t.after(() => site.close());
      const from = (address, more, path = "/shop/item/1") => get(site, path, HOME, { "X-Forwarded-For": address, "X-Real-IP": "", ...more });
      assert.deepEqual([(await from(HOME)).status, (await from(CLOUD)).status, (await from(CLOUD, { authorization: "me" })).status], [200, 403, 200]);
      assert.equal((await from(CLOUD, {}, "/feed")).text, "feed");
      assert.match(app.scraperCheck.robotsLines().join("\n"), /GPTBot/);
    });
  });
}

test("files with @fastify/static", async (t) => {
  const app = fastify5();
  await app.register(scraperCheck, { check: await make({ staticPaths: ["/public/"] }) });
  await app.register(files, { root: import.meta.dirname, prefix: "/public/" });
  const site = await listen(app);
  t.after(() => site.close());
  assert.equal((await get(site, "/public/common.mjs", CLOUD)).status, 200);
});

test("NestJS", async (t) => {
  createRequire(import.meta.url)("reflect-metadata");
  const { Controller, Get, Module } = await import("@nestjs/common");
  const { NestFactory } = await import("@nestjs/core");
  const { FastifyAdapter } = await import("@nestjs/platform-fastify");
  class Shop { item() { return "the page"; } }
  Get("item/:n")(Shop.prototype, "item", Object.getOwnPropertyDescriptor(Shop.prototype, "item"));
  Controller()(Shop);
  class App {}
  Module({ controllers: [Shop] })(App);
  const app = await NestFactory.create(App, new FastifyAdapter(), { logger: false });
  await app.register(scraperCheck, { check: await make() });
  await app.listen(0, "127.0.0.1");
  t.after(() => app.close());
  const site = { url: await app.getUrl() };
  assert.deepEqual([(await get(site, "/item/1")).text, (await get(site, "/item/1", CLOUD)).status, (await pass(site)).status], ["the page", 403, 303]);
});

test("a mistake in the settings", () => assert.rejects(async () => { await fastify5().register(scraperCheck, { exemptPath: [] }); }, /exemptPath/));
