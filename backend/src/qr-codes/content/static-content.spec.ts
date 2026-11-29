import type { StaticType } from '../qr-types';
import { validateStaticContent } from './static-content';

const ok = (type: StaticType, content: unknown) => {
  const result = validateStaticContent(type, content);
  expect(result.errors).toEqual({});
  return result.value;
};
const errors = (type: StaticType, content: unknown) => validateStaticContent(type, content).errors;

describe('static content', () => {
  it('website needs an http(s) url', () => {
    expect(ok('website', { url: ' https://example.com ' })).toEqual({ url: 'https://example.com' });
    expect(errors('website', { url: 'javascript:alert(1)' })).toEqual({ 'content.url': 'invalid_url' });
    expect(errors('website', { url: 'mailto:a@b.co' })).toEqual({ 'content.url': 'invalid_url' });
    expect(errors('website', {})).toEqual({ 'content.url': 'required' });
  });

  it('text allows up to 500 characters, in any language', () => {
    expect(ok('text', { text: 'x'.repeat(500) })).toEqual({ text: 'x'.repeat(500) });
    expect(ok('text', { text: 'مرحبا بكم' })).toEqual({ text: 'مرحبا بكم' });
    expect(errors('text', { text: 'x'.repeat(501) })).toEqual({ 'content.text': 'too_long' });
  });

  it('wifi needs a network name, a known security and a password unless the network is open', () => {
    expect(ok('wifi', { ssid: 'Cafe', password: 'secret12', security: 'WPA' })).toEqual({
      ssid: 'Cafe', password: 'secret12', security: 'WPA', hidden: false,
    });
    expect(ok('wifi', { ssid: 'Open', password: 'ignored', security: 'none', hidden: true })).toEqual({
      ssid: 'Open', security: 'none', hidden: true,
    });
    expect(errors('wifi', { ssid: '', security: 'WPA2' })).toEqual({ 'content.ssid': 'required', 'content.security': 'invalid' });
    expect(errors('wifi', { ssid: 'A', security: 'WEP' })).toEqual({ 'content.password': 'required' });
    expect(errors('wifi', { ssid: 'A', security: 'none', hidden: 'yes' })).toEqual({ 'content.hidden': 'invalid' });
  });

  it('email needs a valid address', () => {
    expect(ok('email', { to: 'a@b.co', subject: 'Hi', body: 'Hello' })).toEqual({ to: 'a@b.co', subject: 'Hi', body: 'Hello' });
    expect(errors('email', { to: 'nope' })).toEqual({ 'content.to': 'invalid' });
  });

  it('sms takes a phone number; whatsapp needs international digits', () => {
    expect(ok('sms', { phone: '+20 100 123 4567', message: 'Hi' })).toEqual({ phone: '+20 100 123 4567', message: 'Hi' });
    expect(errors('sms', { phone: 'call me' })).toEqual({ 'content.phone': 'invalid' });
    expect(ok('whatsapp', { phone: '201001234567' })).toEqual({ phone: '201001234567' });
    expect(errors('whatsapp', { phone: '+20 100' })).toEqual({ 'content.phone': 'invalid' });
  });

  it('location takes coordinates or a maps link', () => {
    expect(ok('location', { lat: 30.04, lng: 31.23 })).toEqual({ lat: 30.04, lng: 31.23 });
    expect(ok('location', { mapsUrl: 'https://maps.app.goo.gl/abc' })).toEqual({ mapsUrl: 'https://maps.app.goo.gl/abc' });
    expect(errors('location', { lat: 91 })).toEqual({ 'content.lat': 'invalid', 'content.lng': 'required' });
    expect(errors('location', { mapsUrl: 'javascript:x' })).toEqual({ 'content.mapsUrl': 'invalid_url' });
  });

  it('drops unknown keys and rejects a missing or non-object content', () => {
    expect(ok('text', { text: 'a', extra: 'x', constructor: 'y' })).toEqual({ text: 'a' });
    expect(errors('text', 'hello')).toEqual({ content: 'invalid' });
    expect(errors('text', undefined)).toEqual({ content: 'required' });
  });
});
