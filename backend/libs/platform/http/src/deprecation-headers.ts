import type { RouteDefinition } from '@contracts/platform';
import { HttpHeader } from './http-header.enum.ts';

/** `Deprecation`, `Sunset` and `Link` headers of the contract's deprecated routes. */
export class DeprecationHeaders {
  /**
   * Builds the `Deprecation`, `Sunset` and `Link` headers of a deprecated route.
   * @param route Route definition.
   * @param replacementPath Path of the route that replaces it.
   * @returns The headers.
   */
  static forRoute(
    route: RouteDefinition,
    replacementPath: string | null = null,
  ): Record<string, string> {
    const deprecated = route.deprecated;
    if (deprecated === undefined) {
      return {};
    }
    const headers: Record<string, string> = {
      [HttpHeader.Deprecation]: `@${Math.floor(DeprecationHeaders.startOf(deprecated.since) / 1000)}`,
      [HttpHeader.Sunset]: new Date(
        DeprecationHeaders.startOf(deprecated.sunset),
      ).toUTCString(),
    };
    if (replacementPath !== null) {
      headers[HttpHeader.Link] =
        `<${replacementPath}>; rel="successor-version"`;
    }
    return headers;
  }

  /**
   * `true` from 00:00 UTC of the `sunset` date.
   * @param route Route definition.
   * @param now Current instant.
   * @returns `true` after the sunset.
   */
  static isSunset(route: RouteDefinition, now: Date): boolean {
    if (route.deprecated === undefined) {
      return false;
    }
    return now.getTime() >= DeprecationHeaders.startOf(route.deprecated.sunset);
  }

  private static startOf(date: string): number {
    return Date.parse(`${date}T00:00:00Z`);
  }
}
