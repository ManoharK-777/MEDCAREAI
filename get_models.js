const OPENROUTER_URL = "https://openrouter.ai/api/v1/models";

async function fetchModels() {
    const res = await fetch(OPENROUTER_URL);
    const data = await res.json();
    const freeModels = data.data.filter(m => m.id.endsWith(':free')).map(m => m.id);
    console.log("Free Models:", freeModels.slice(0, 10)); // print first 10
}

fetchModels();
