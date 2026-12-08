document.body.insertAdjacentHTML("afterbegin",`<nav><a href="/" style="text-decoration:none"><b>IGNITIA</b></a><div><a href="/">Home</a><a href="/events.html">Events</a><a href="/schedule.html">Schedule</a><a href="/register.html">Register</a></div></nav>`);
document.body.insertAdjacentHTML("beforeend",`<footer>Ignitia 2k27 · PSIT Kanpur · Avengers: Assemble</footer>`);
const api=(u,o)=>fetch(u,o&&{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(o)}).then(async r=>{const d=await r.json();if(!r.ok)throw new Error(d.error);return d});
const fmt=d=>new Date(d).toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"});
