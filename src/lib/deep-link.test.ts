import { describe, expect, it } from 'vitest';
import { isValidUrl, readDeepLink, stripTokenFromUrl } from './deep-link';

describe('readDeepLink', () => {
  it('reads url and dashboardId from the query and the token from the fragment', () => {
    expect(
      readDeepLink({ search: '?url=https://a.sisense.com&dashboardId=d1', hash: '#token=t1' }),
    ).toEqual({ url: 'https://a.sisense.com', token: 't1', dashboardId: 'd1' });
  });

  it('accepts ?token= as a fallback and ignores blank values', () => {
    expect(readDeepLink({ search: '?token=t2&dashboardId=%20', hash: '' })).toEqual({
      url: undefined,
      token: 't2',
      dashboardId: undefined,
    });
  });
});

describe('stripTokenFromUrl', () => {
  it('removes the token and keeps the rest', () => {
    window.history.replaceState(null, '', '/?url=x&token=q#token=h&other=1');
    stripTokenFromUrl();
    expect(window.location.search).toBe('?url=x');
    expect(window.location.hash).toBe('#other=1');
  });
});

describe('isValidUrl', () => {
  it('accepts http(s) only', () => {
    expect(isValidUrl('https://a.com')).toBe(true);
    expect(isValidUrl('ftp://a.com')).toBe(false);
    expect(isValidUrl('nope')).toBe(false);
  });
});
