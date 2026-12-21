#!/usr/bin/env node
/**
 * Apply FORGE's first-party product identity to the pinned OpenHands clients.
 * Upstream source and license files remain untouched except for UI identity assets.
 * Safe to run repeatedly; CI and Vercel build commands use this script.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const web = path.join(root, "upstream/agent-canvas");
const mobile = path.join(root, "apps/mobile-upstream");

const mark = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#14532d"/><stop offset="1" stop-color="#84cc16"/></linearGradient></defs>
  <rect width="128" height="128" rx="28" fill="#f7faf7"/>
  <path d="M28 24h74v20H51v16h43v19H51v25H28z" fill="url(#g)"/>
  <path d="M28 24h74v20H51v16h43v19H51v25H28z" fill="none" stroke="#14532d" stroke-opacity=".16" stroke-width="2"/>
</svg>`;

const logo = `<svg xmlns="http://www.w3.org/2000/svg" width="148" height="100" viewBox="0 0 148 100" fill="none">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#14532d"/><stop offset="1" stop-color="#84cc16"/></linearGradient></defs>
  <rect x="2" y="2" width="96" height="96" rx="22" fill="#f7faf7"/>
  <path d="M25 20h55v16H43v13h32v15H43v20H25z" fill="url(#g)"/>
  <text x="111" y="61" fill="currentColor" font-family="Inter,Arial,sans-serif" font-size="25" font-weight="750" letter-spacing="-1.2">FORGE</text>
</svg>`;

function requireFile(file) {
  if (!fs.existsSync(file)) throw new Error(`Expected upstream file not found: ${path.relative(root, file)}`);
  return fs.readFileSync(file, "utf8");
}
function write(file, content) {
  fs.writeFileSync(file, content.endsWith("\n") ? content : content + "\n");
  console.log(`FORGE branded: ${path.relative(root, file)}`);
}

const rootTsx = path.join(web, "src/root.tsx");
let rootSource = requireFile(rootTsx);
if (!rootSource.includes('{ title: "FORGE" }')) {
  if (!rootSource.includes('{ title: "OpenHands" }')) throw new Error("Could not locate Agent Canvas document title; upstream layout changed.");
  rootSource = rootSource.replace('{ title: "OpenHands" }', '{ title: "FORGE" }');
  write(rootTsx, rootSource);
}

const manifestPath = path.join(web, "public/site.webmanifest");
const manifest = JSON.parse(requireFile(manifestPath));
manifest.name = "FORGE";
manifest.short_name = "FORGE";
manifest.description = "FORGE — your AI-powered work and development platform.";
manifest.theme_color = "#14532d";
manifest.background_color = "#f7faf7";
write(manifestPath, JSON.stringify(manifest, null, 2));

write(path.join(web, "public/favicon.svg"), mark);
write(path.join(web, "src/assets/branding/openhands-logo.svg"), logo);

const appJsonPath = path.join(mobile, "app.json");
const app = JSON.parse(requireFile(appJsonPath));
app.expo.name = "FORGE";
app.expo.slug = "forge-mobile";
app.expo.scheme = "forge";
app.expo.ios.bundleIdentifier = "app.forge.mobile";
app.expo.android.package = "app.forge.mobile";
app.expo.ios.infoPlist.NSCameraUsageDescription = "FORGE uses the camera to scan a pairing QR code from your Agent Server.";
app.expo.ios.infoPlist.NSPhotoLibraryUsageDescription = "FORGE can read a pairing QR code from a photo you choose.";
app.expo.ios.infoPlist.NSLocalNetworkUsageDescription = "FORGE uses your local network to connect to an Agent Server you control.";
app.expo.plugins = app.expo.plugins.map((plugin) => {
  if (Array.isArray(plugin) && plugin[0] === "expo-camera") return ["expo-camera", { cameraPermission: "FORGE uses the camera to scan a pairing QR code from your Agent Server." }];
  if (Array.isArray(plugin) && plugin[0] === "expo-image-picker") return ["expo-image-picker", { cameraPermission: "FORGE uses the camera to scan a pairing QR code from your Agent Server.", photosPermission: "FORGE can read a pairing QR code from a photo you choose." }];
  return plugin;
});
write(appJsonPath, JSON.stringify(app, null, 2));

const mobilePackagePath = path.join(mobile, "package.json");
const mobilePackage = JSON.parse(requireFile(mobilePackagePath));
mobilePackage.description = "FORGE native mobile client for AI agents and automations.";
write(mobilePackagePath, JSON.stringify(mobilePackage, null, 2));
write(path.join(mobile, "assets/branding/openhands-logo.svg"), logo);

console.log("FORGE identity applied. Upstream LICENSE and attribution files are preserved.");
