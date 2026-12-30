import type { ScraperCheck, Settings } from "scraper-check";
import type { FastifyPluginAsync, FastifyRequest } from "fastify";

/** Every setting of scraper-check. The functions are given the request. */
export type Options = Partial<Omit<Settings, "signedIn" | "onAsked" | "onPassed">> & {
  /** true for people who are never asked. Left out: isAuthenticated(), if your sign-in has put that there (Passport does). */
  signedIn?: (about: FastifyRequest) => boolean | Promise<boolean>;
  onAsked?: (about: FastifyRequest, why: string) => unknown;
  onPassed?: (about: FastifyRequest, why: string) => unknown;
};

/** Register it after your sessions and sign-in. With { check } it takes a ScraperCheck you have made already. */
export const scraperCheck: FastifyPluginAsync<Options | { check: ScraperCheck }>;

declare module "fastify" {
  interface FastifyInstance {
    scraperCheck: ScraperCheck;
  }
  interface FastifyContextConfig {
    /** false = nobody is ever asked at this route. */
    scraperCheck?: false;
  }
}
