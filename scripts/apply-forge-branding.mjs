#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const web = path.join(root, "upstream/agent-canvas");
const mobile = path.join(root, "apps/mobile-upstream");
const iconPng = Buffer.from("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", "base64");
const mark = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#14532d"/><stop offset="1" stop-color="#84cc16"/></linearGradient></defs><rect width="128" height="128" rx="28" fill="#f7faf7"/><path d="M28 24h74v20H51v16h43v19H51v25H28z" fill="url(#g)"/></svg>`;
const logo = `<svg xmlns="http://www.w3.org/2000/svg" width="190" height="100" viewBox="0 0 190 100" fill="none"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#14532d"/><stop offset="1" stop-color="#84cc16"/></linearGradient></defs><rect x="2" y="2" width="96" height="96" rx="22" fill="#f7faf7"/><path d="M25 20h55v16H43v13h32v15H43v20H25z" fill="url(#g)"/><text x="111" y="61" fill="currentColor" font-family="Inter,Arial,sans-serif" font-size="25" font-weight="750" letter-spacing="-1.2">FORGE</text></svg>`;
function read(p){if(!fs.existsSync(p))throw new Error("Missing upstream file: "+path.relative(root,p));return fs.readFileSync(p,"utf8")}
function write(p,s){fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,s.endsWith("\n")?s:s+"\n");console.log("FORGE branded:",path.relative(root,p))}
function png(p){fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,iconPng);console.log("FORGE icon generated:",path.relative(root,p))}
const rt=path.join(web,"src/root.tsx");let source=read(rt);if(!source.includes('{ title: "FORGE" }')){if(!source.includes('{ title: "OpenHands" }'))throw new Error("Agent Canvas title changed upstream");write(rt,source.replace('{ title: "OpenHands" }','{ title: "FORGE" }'))}
const mp=path.join(web,"public/site.webmanifest");const manifest=JSON.parse(read(mp));Object.assign(manifest,{name:"FORGE",short_name:"FORGE",description:"FORGE — your AI-powered work and development platform.",theme_color:"#14532d",background_color:"#f7faf7",icons:[{src:"forge-icon.png",sizes:"512x512",type:"image/png"}]});write(mp,JSON.stringify(manifest,null,2));
write(path.join(web,"public/favicon.svg"),mark);write(path.join(web,"src/assets/branding/openhands-logo.svg"),logo);png(path.join(web,"public/forge-icon.png"));
const ap=path.join(mobile,"app.json");const app=JSON.parse(read(ap));app.expo.name="FORGE";app.expo.slug="forge-mobile";app.expo.scheme="forge";app.expo.icon="./assets/forge-icon.png";app.expo.splash.image="./assets/forge-icon.png";app.expo.ios.bundleIdentifier="app.forge.mobile";app.expo.android.package="app.forge.mobile";app.expo.android.adaptiveIcon.foregroundImage="./assets/forge-icon.png";app.expo.ios.infoPlist.NSCameraUsageDescription="FORGE uses the camera to scan a pairing QR code from your Agent Server.";app.expo.ios.infoPlist.NSPhotoLibraryUsageDescription="FORGE can read a pairing QR code from a photo you choose.";app.expo.ios.infoPlist.NSLocalNetworkUsageDescription="FORGE uses your local network to connect to an Agent Server you control.";app.expo.plugins=app.expo.plugins.map(p=>Array.isArray(p)&&p[0]==="expo-camera"?["expo-camera",{cameraPermission:"FORGE uses the camera to scan a pairing QR code from your Agent Server."}]:Array.isArray(p)&&p[0]==="expo-image-picker"?["expo-image-picker",{cameraPermission:"FORGE uses the camera to scan a pairing QR code from your Agent Server.",photosPermission:"FORGE can read a pairing QR code from a photo you choose."}]:p);write(ap,JSON.stringify(app,null,2));png(path.join(mobile,"assets/forge-icon.png"));
const pkgp=path.join(mobile,"package.json");const pkg=JSON.parse(read(pkgp));pkg.description="FORGE native mobile client for AI agents and automations.";write(pkgp,JSON.stringify(pkg,null,2));write(path.join(mobile,"assets/branding/openhands-logo.svg"),logo);

for (const [relative, pairs] of [
  ["apps/mobile-upstream/src/screens/ConnectScreen.tsx", [
    ["OpenHands Mobile", "FORGE"],
    ["your OpenHands laptop", "your Agent Server"],
    ["Photograph the pairing QR from Agent Canvas Settings → Mobile.", "Scan the pairing QR from FORGE web Settings → Mobile."]
  ]],
  ["apps/mobile-upstream/src/screens/ConversationListScreen.tsx", [
    ["Could not load conversations. Is OpenHands still running?", "Could not load conversations. Is your Agent Server still running?"],
    ["<Text style={styles.wordmark}>OpenHands</Text>", "<Text style={styles.wordmark}>FORGE</Text>"]
  ]]
]) {
  const file = path.join(root, relative);
  let content = read(file);
  for (const [from, to] of pairs) content = content.replaceAll(from, to);
  write(file, content);
}


const authGateSource = read(path.join(root, "patches/forge-auth-gate.tsx"));
write(path.join(web, "src/components/forge/forge-auth-gate.tsx"), authGateSource);

const agentRouteSource = read(path.join(root, "server/forge-agent-route.ts"));
write(path.join(web, "src/routes/api-agent.ts"), agentRouteSource);

const routesConfigPath = path.join(web, "src/routes.ts");
let routesConfig = read(routesConfigPath);
if (!routesConfig.includes('route("api/agent", "routes/api-agent.ts")')) {
  routesConfig = routesConfig.replace("export default [", 'export default [\n  route("api/agent", "routes/api-agent.ts"),');
}
write(routesConfigPath, routesConfig);

const webPackagePath = path.join(web, "package.json");
const webPackage = JSON.parse(read(webPackagePath));
webPackage.dependencies["@neon/neon-js"] = "0.10.3";
webPackage.dependencies["@vercel/sandbox"] = "5.4.1";
webPackage.dependencies["@neondatabase/serverless"] = "1.2.2";
write(webPackagePath, JSON.stringify(webPackage, null, 2));

const layoutPath = path.join(web, "src/routes/root-layout.tsx");
let layoutSource = read(layoutPath);
if (!layoutSource.includes('import { ForgeAuthGate } from "#/components/forge/forge-auth-gate";')) {
  layoutSource = layoutSource.replace(
    'import React from "react";',
    'import React from "react";\nimport { ForgeAuthGate } from "#/components/forge/forge-auth-gate";'
  );
}
const oldMainApp = `export default function MainApp() {
  return (
    <CloudOrganizationBoundary>
      <MainAppContent />
    </CloudOrganizationBoundary>
  );
}`;
const newMainApp = `export default function MainApp() {
  return (
    <ForgeAuthGate>
      <CloudOrganizationBoundary>
        <MainAppContent />
      </CloudOrganizationBoundary>
    </ForgeAuthGate>
  );
}`;
if (layoutSource.includes(oldMainApp)) {
  layoutSource = layoutSource.replace(oldMainApp, newMainApp);
} else if (!layoutSource.includes("<ForgeAuthGate>")) {
  throw new Error("Could not safely attach the FORGE sign-in gate to the Agent Canvas root layout");
}
write(layoutPath, layoutSource);

console.log("FORGE identity and sign-in gate applied; upstream licenses and attribution are preserved.");
