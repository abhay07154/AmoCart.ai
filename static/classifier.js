async function load() {
    await tf.setBackend("cpu");
    await tf.ready();
    const labels = await (await fetch('/static/model/labels.json')).json();
    const model = await tf.loadLayersModel('/static/model/model.json');
    return { labels, model };
}
let pending;
export async function classify(canvas) {
    const pixels = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
    let detail = 0;
    for (let i = 4; i < pixels.length; i += 4)
        detail += Math.abs(pixels[i + 1] - pixels[i - 3]);
    if (detail * 4 / pixels.length < 1.2)
        return [];
    const start = performance.now();
    const { model, labels } = await (pending ??= load().catch(e => { pending = undefined; throw e; }));
    const values = tf.tidy(() => Array.from(model.predict(tf.browser.fromPixels(canvas).resizeBilinear([224, 224], true).toFloat().div(127.5).sub(1).expandDims()).dataSync()));
    if (values.length !== labels.length)
        throw Error('Model and labels differ');
    const results = values.map((score, i) => ({ name: labels[i].split(',')[0], score })).sort((a, b) => b.score - a.score).slice(0, 3);
    performance.measure('amocart.mobilenet', { start, detail: { costINR: 0, score: results[0].score } });
    return results;
}
