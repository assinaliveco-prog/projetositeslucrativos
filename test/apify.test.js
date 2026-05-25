import test from "node:test";
import assert from "node:assert/strict";
import { mapApifyItem } from "../src/providers/apifyProvider.js";

test("maps Google Maps Apify item to lead schema", () => {
  const item = {
    title: "Padaria Boa Vista",
    categoryName: "Padaria",
    address: "Rua das Flores, 123, Curitiba, PR",
    city: "Curitiba",
    phone: "+55 41 99999-0000",
    website: "",
    totalScore: 4.2,
    reviewsCount: 87,
    url: "https://maps.google.com/?cid=123"
  };
  const lead = mapApifyItem(item);
  assert.equal(lead.businessName, "Padaria Boa Vista");
  assert.equal(lead.category, "Padaria");
  assert.equal(lead.city, "Curitiba");
  assert.equal(lead.phone, "+55 41 99999-0000");
  assert.equal(lead.website, "");
  assert.equal(lead.rating, 4.2);
  assert.equal(lead.reviewCount, 87);
  assert.equal(lead.source, "apify");
  assert.equal(lead.googleMapsUri, "https://maps.google.com/?cid=123");
  assert.equal(lead.outreachConsent, false);
});

test("handles alternative apify field names", () => {
  const item = {
    name: "Salão Brilho",
    primaryCategory: "Salão de Beleza",
    formattedAddress: "Av X, 1",
    phoneNumber: "(11) 4002-8922",
    websiteUrl: "https://salao.example",
    rating: 3.1,
    userRatingsTotal: 12,
    googleMapsUrl: "https://g.co/maps/abc",
    emails: ["contato@salao.example"]
  };
  const lead = mapApifyItem(item);
  assert.equal(lead.businessName, "Salão Brilho");
  assert.equal(lead.category, "Salão de Beleza");
  assert.equal(lead.website, "https://salao.example");
  assert.equal(lead.email, "contato@salao.example");
  assert.equal(lead.rating, 3.1);
  assert.equal(lead.reviewCount, 12);
});
