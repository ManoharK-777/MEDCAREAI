const OPENROUTER_URL = "https://openrouter.ai/api/v1/models";

async function fetchModels() {
    const res = await fetch(OPENROUTER_URL);
    const data = await res.json();
    const freeModels = data.data.filter(m => m.id.endsWith(':free')).map(m => m.id);
    const target = freeModels.filter(id => id.includes('llama') || id.includes('mistral') || id.includes('gemma'));
    console.log(target.join('\n'));
}

fetchModels();
