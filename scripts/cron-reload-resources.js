// Surge Cron Script: Weekly auto-reload profile & all external rule-sets/scripts
// Schedule: Every Sunday 04:00 (cronexp="0 4 * * 0")
// Maintained by Antigravity-Desktop in cansome5/shadowrokect

$httpAPI("POST", "/v1/profiles/reload", {}, (result) => {
  console.log("[AutoReload] Weekly Surge external resources reload completed.");
  $done();
});
