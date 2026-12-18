// A named Sitespeed profile by itself does not throttle traffic in external mode.
// Limit just this Chrome tab, without changing the runner's network.
module.exports = async function limitMobileConnection(context, commands) {
  await commands.cdp.send('Network.enable');
  await commands.cdp.send('Network.emulateNetworkConditions', {
    offline:false, connectionType:'cellular2g', latency:450,
    downloadThroughput:32000, uploadThroughput:16000
  });
  await commands.cdp.send('Page.addScriptToEvaluateOnNewDocument', {
    source:"Object.defineProperty(navigator, 'connection', { value:{effectiveType:'2g', saveData:true, downlink:0.256, rtt:450} })"
  });
};
