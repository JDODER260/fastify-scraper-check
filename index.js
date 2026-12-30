"use strict";
/** For Fastify: await app.register(scraperCheck, { ... }). All rules are in the package scraper-check. */
const { ScraperCheck, visitOf } = require("scraper-check");

const POLICIES = ["content-security-policy", "content-security-policy-report-only"];

/** @fastify/passport and others put isAuthenticated() on a request. */
const passport = (request) => typeof request.isAuthenticated === "function" && request.isAuthenticated();

async function scraperCheck(app, options) {
  const { check = new ScraperCheck({ signedIn: passport, ...options }) } = options;
  app.decorate("scraperCheck", check);
  app.addHook("onRequest", async (request, reply) => {
    // They left. With nobody there, their address can't be asked for any more.
    if (request.raw.socket.destroyed || request.routeOptions?.config?.scraperCheck === false) return;
    const answer = await check.check({
      ...visitOf(request.raw), target: request.originalUrl, native: request, route: request.is404 ? undefined : request.routeOptions?.url,
      remote: request.ip ?? "", https: request.protocol === "https", // these follow your trustProxy setting
    });
    if (!answer) return;
    if (answer.asking) {
      for (const name of POLICIES) {
        for (const response of [reply, reply.raw]) { // @fastify/helmet writes on the raw one
          const policy = response.getHeader(name);
          if (policy === undefined) continue;
          const changed = [policy].flat().map((one) => check.csp(String(one)));
          if (response === reply) reply.header(name, changed);
          else response.setHeader(name, changed);
        }
      }
    }
    reply.code(answer.status);
    for (const [name, value] of answer.headers) reply.header(name, value);
    return reply.send(answer.body);
  });
}

// For the whole app, not only for what is registered beside it. It is what fastify-plugin does.
scraperCheck[Symbol.for("skip-override")] = true;
scraperCheck[Symbol.for("fastify.display-name")] = "fastify-scraper-check";
exports.scraperCheck = scraperCheck;
