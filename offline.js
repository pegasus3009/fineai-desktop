const retry = () => window.offline.retry();
document.getElementById('retry').onclick = retry;
window.addEventListener('online', retry);
setInterval(() => { if (navigator.onLine) retry(); }, 30000);
