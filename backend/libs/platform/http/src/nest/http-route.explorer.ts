import {
  Inject,
  Injectable,
  type OnApplicationBootstrap,
  type Type,
} from '@nestjs/common';
import { DiscoveryService, MetadataScanner, Reflector } from '@nestjs/core';
import { AccessKind } from '@contracts/platform';
import { SignatureVerifier } from '@platform/webhooks';
import { ErrorCatalogRegistry } from '../error-catalog-registry.ts';
import { HttpRouteRegistry } from '../http-route-registry.ts';
import type { HttpModuleOptions } from './http-module-options.ts';
import { HTTP_OPTIONS } from './http.tokens.ts';
import type { EndpointMetadata } from './endpoint-metadata.ts';
import { HttpMetadataKey } from './http-metadata-key.enum.ts';
import type { ResourceMetadata } from './resource-metadata.ts';

/**
 * Registers each handler with `@Endpoint` in the route registry and checks, at startup, that the
 * contract has all its routes, that the catalog covers all its error codes and that each signed route names a
 * declared webhook sender.
 */
@Injectable()
export class HttpRouteExplorer implements OnApplicationBootstrap {
  constructor(
    private readonly discovery: DiscoveryService,
    private readonly scanner: MetadataScanner,
    private readonly reflector: Reflector,
    private readonly registry: HttpRouteRegistry,
    private readonly catalogs: ErrorCatalogRegistry,
    @Inject(HTTP_OPTIONS) private readonly options: HttpModuleOptions,
    private readonly signatures: SignatureVerifier,
  ) {}

  onApplicationBootstrap(): void {
    for (const wrapper of this.discovery.getControllers()) {
      const metatype = wrapper.metatype;
      if (metatype === null || metatype === undefined) {
        continue;
      }
      this.registerController(metatype as Type<unknown>);
    }
    this.registry.assertComplete(this.options.contract);
    this.catalogs.assertCovers(this.options.contract);
    this.assertSignedSources();
  }

  private assertSignedSources(): void {
    const unknown = Object.values(this.options.contract.routes)
      .filter(
        (route) =>
          route.access.kind === AccessKind.Signed &&
          !this.signatures.knows(route.access.source ?? ''),
      )
      .map((route) => `${route.id} (${route.access.source ?? ''})`)
      .sort();
    if (unknown.length > 0) {
      throw new Error(
        `Signed routes name webhook sources HttpModule does not declare: ${unknown.join(', ')}`,
      );
    }
  }

  private registerController(metatype: Type<unknown>): void {
    const prototype: object = metatype.prototype as object;
    const resource = this.reflector.get<ResourceMetadata | undefined>(
      HttpMetadataKey.Resource,
      metatype,
    ) ?? { name: metatype.name, options: {} };
    for (const handlerName of this.scanner.getAllMethodNames(prototype)) {
      const handler: unknown = Reflect.get(prototype, handlerName);
      if (typeof handler !== 'function') {
        continue;
      }
      const endpoint = this.reflector.get<EndpointMetadata | undefined>(
        HttpMetadataKey.Endpoint,
        handler,
      );
      if (endpoint === undefined) {
        continue;
      }
      this.registry.register({
        route: endpoint.route,
        options: endpoint.options,
        resource,
        controller: metatype.name,
        handler: handlerName,
      });
    }
  }
}
