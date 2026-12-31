// A page in the background may look at the clock only once a second. A worker may do it all the time.
setInterval(() => postMessage(0), 25);
