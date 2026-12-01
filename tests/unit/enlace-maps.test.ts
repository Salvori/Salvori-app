import { describe, expect, it } from "vitest";
import { coordenadasDeUrl, esEnlaceGoogleMaps } from "@/lib/enlace-maps";

describe("enlace de Google Maps", () => {
  it("acepta solo enlaces https de Google", () => {
    expect(esEnlaceGoogleMaps("https://maps.app.goo.gl/mNXBozeX7LeDzWLJ8")).toBe(true);
    expect(esEnlaceGoogleMaps("https://www.google.com/maps/place/x")).toBe(true);
    expect(esEnlaceGoogleMaps("https://google.com.evil.co/maps")).toBe(false);
    expect(esEnlaceGoogleMaps("http://maps.app.goo.gl/x")).toBe(false);
    expect(esEnlaceGoogleMaps("no es un enlace")).toBe(false);
  });

  it("prefiere el pin del lugar (!3d!4d) sobre el centro de la vista (@)", () => {
    const url =
      "https://www.google.com/maps/place/Mora+Castilla/@2.4485314,-76.6132084,15.2z/data=!4m7!3m6!1s0x8e3:0xe49!8m2!3d2.4435377!4d-76.6036856!16s";
    expect(coordenadasDeUrl(url)).toEqual({ lat: 2.4435377, lng: -76.6036856 });
  });

  it("lee ?q=lat,lng y @lat,lng", () => {
    expect(coordenadasDeUrl("https://maps.google.com/?q=2.44,-76.61")).toEqual({ lat: 2.44, lng: -76.61 });
    expect(coordenadasDeUrl("https://www.google.com/maps/@2.4419,-76.6063,17z")).toEqual({ lat: 2.4419, lng: -76.6063 });
    expect(coordenadasDeUrl("https://www.google.com/maps/search/panaderia")).toBeNull();
  });
});
