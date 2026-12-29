// Browsers pause a hidden game but not this small clock, so shared animals keep swimming for everyone else.
setInterval(() => postMessage(0), 100);
