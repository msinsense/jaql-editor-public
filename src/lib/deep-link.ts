import { type ConnectionDeepLink, readConnectionDeepLink } from '@/shared/bootstrap';

export { isValidUrl, stripTokenFromUrl } from '@/shared/bootstrap';

export type DeepLink = ConnectionDeepLink;

/**
 * Reads a deep link like `/?url=https://my.sisense.com&dashboardId=abc#token=...`.
 * See readConnectionDeepLink in src/shared/bootstrap.
 */
export function readDeepLink(location: Pick<Location, 'search' | 'hash'>): DeepLink {
  const { query: _query, ...link } = readConnectionDeepLink(location);
  return link;
}
