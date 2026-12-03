export async function onRequestPost(context) {
  const corsHeaders = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
  };

  try {
    const body = await context.request.json();
    const { name, dob, tob, moonRashi, lagnaRashi, nakIndex, timeline } = body;
    const apiKey = context.env.GEMINI_API_KEY;

    const rashiNamesEn = ["Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo", "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces"];
    const rashiNamesOr = ["ମେଷ", "ବୃଷ", "ମିଥୁନ", "କର୍କଟ", "ସିଂହ", "କନ୍ୟା", "ତୁଳା", "ବିଛା", "ଧନୁ", "ମକର", "କୁମ୍ଭ", "ମୀନ"];
    const t0 = timeline?.[0] || {};

    if (apiKey) {
      const prompt = `You are a master Vedic Astrologer trained in Jagannath Panji, Parashari Gochar Phala, Bhinnashtakavarga (BAV), Vedha obstructions, and Vimshottari Mahadasha-Antardasha-Pratyantardasha synthesis.

Analyze this native's 12-month horizon (${timeline?.[0]?.labelEn} to ${timeline?.[11]?.labelEn}):
- Name: ${name}, DOB: ${dob}, TOB: ${tob}
- Janma Rashi (Moon): ${rashiNamesEn[moonRashi]} | Lagna: ${rashiNamesEn[lagnaRashi]}
- Active Dasha at Start: ${t0.dasha?.md} MD / ${t0.dasha?.ad} AD / ${t0.dasha?.pd} PD
- Monthly Gochar + Dasha Data: ${JSON.stringify(timeline?.map(m => ({
        month: m.labelEn,
        md: m.dasha.md, ad: m.dasha.ad, pd: m.dasha.pd,
        jupHouseFromMoon: m.housesFromMoon.Jupiter, jupBAV: m.jupBAV, jupVedha: m.jupVedha.status,
        satHouseFromMoon: m.housesFromMoon.Saturn, satBAV: m.satBAV,
        score: m.score
      })))}

Return valid JSON ONLY (no markdown fences) with two keys:
{
  "reportHtmlEn": "Clean HTML using <h4>, <p>, <ul><li> covering: 1. Dasha-Gochar Strategic Overview (MD/AD/PD interplay), 2. Married Life & Family Harmony across the 12 months, 3. Career, Finance & Peak Opportunity Windows (citing BAV bindus & Vedha), 4. Health & Constitutional Care, 5. Classical Shastric Remedies (Mantra, Dana, Upavasa).",
  "reportHtmlOr": "Complete, natural, respectful Odia (ଓଡ଼ିଆ) translation of the exact same 5 sections using <h4>, <p>, <ul><li> tags."
}`;

      for (const model of ["gemini-3.8-flash-lite", "gemini-3.0-flash"]) {
        try {
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), 9500);

          const res = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
            {
              method: "POST",
              signal: controller.signal,
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                contents: [{ parts: [{ text: prompt }] }],
                generationConfig: {
                  maxOutputTokens: 3400,
                  responseMimeType: "application/json",
                },
              }),
            }
          );
          clearTimeout(timer);

          const data = await res.json();
          const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
          if (res.ok && rawText) {
            const parsed = JSON.parse(rawText);
            if (parsed.reportHtmlEn && parsed.reportHtmlOr) {
              return new Response(JSON.stringify(parsed), {
                status: 200,
                headers: { "Content-Type": "application/json", ...corsHeaders },
              });
            }
          }
        } catch (_) {}
      }
    }

    // Zero-Failure Bilingual Fallback Engine (English + Odia)
    const fallback = buildBilingualFallback(name, rashiNamesEn[moonRashi], rashiNamesOr[moonRashi], rashiNamesEn[lagnaRashi], rashiNamesOr[lagnaRashi], timeline);
    return new Response(JSON.stringify(fallback), {
      status: 200,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  }
}

function buildBilingualFallback(name, moonEn, moonOr, lagnaEn, lagnaOr, timeline) {
  const t0 = timeline[0];
  const peak = timeline.filter(m => m.score >= 70).map(m => m.labelEn).join(", ") || "mid-cycle Jupiter aspect months";
  const peakOr = timeline.filter(m => m.score >= 70).map(m => m.labelOr).join(", ") || "ବୃହସ୍ପତିଙ୍କ ଶୁଭ ଦୃଷ୍ଟି ମାସଗୁଡ଼ିକ";

  const reportHtmlEn = `
    <h4>1. Dasha-Gochar Strategic Overview (${t0.dasha.md} MD / ${t0.dasha.ad} AD / ${t0.dasha.pd} PD)</h4>
    <p>For <strong>${name}</strong> (Janma Rashi: <strong>${moonEn}</strong>, Lagna: <strong>${lagnaEn}</strong>), your overarching life climate is governed by <strong>${t0.dasha.md} Mahadasha</strong> and <strong>${t0.dasha.ad} Antardasha</strong>, with <strong>${t0.dasha.pd} Pratyantardasha</strong> triggering immediate events through ${t0.dasha.pdEnd}.</p>
    <p>In Gochar from your natal Moon, Jupiter transits your <strong>${t0.housesFromMoon.Jupiter}th house</strong> (holding <strong>${t0.jupBAV}/8 BAV bindus</strong>, status: ${t0.jupVedha.status}), while Saturn transits your <strong>${t0.housesFromMoon.Saturn}th house</strong> (${t0.satBAV}/8 BAV bindus). Because BAV bindus ≥ 4 amplify positive results and Vedha checks filter false promises, your strongest expansion windows fall during: <strong>${peak}</strong>.</p>

    <h4>2. Married Life & Domestic Harmony</h4>
    <p>When Jupiter aspects or occupies benefic houses (2nd, 5th, 7th, 9th, or 11th from ${moonEn}) without Vedha obstruction, domestic trust and family celebrations flourish naturally. During months when Mars or Saturn aspects the 1st, 7th, or 8th from your natal Moon, prioritize calm evening conversations and avoid bringing workplace stress into household decisions.</p>

    <h4>3. Career, Finance & Peak Opportunity Windows</h4>
    <p>Your running <strong>${t0.dasha.ad} Antardasha</strong> sets the professional theme, while monthly Sun and Mars transits through your 3rd, 6th, 10th, and 11th houses from ${moonEn} act as execution triggers. Focus major launches, client negotiations, and long-term asset commitments in your high-index months, while using lower-index months for auditing contracts and strengthening operational systems.</p>

    <h4>4. Health Constitution & Preventive Care</h4>
    <p>Monitoring Saturn's ${t0.housesFromMoon.Saturn}th-house transit and monthly Mars movements from ${moonEn} helps prevent burnout before it starts. Maintain consistent meal times, morning sunlight exposure, and steady hydration—especially during Pratyantardasha transitions when nervous fatigue can temporarily spike.</p>

    <h4>5. Classical Vedic & Jagannath Panji Remedies</h4>
    <ul>
      <li><strong>Dasha Lord Alignment:</strong> Chanting the Beeja Mantra of your running Antardasha lord (<strong>${t0.dasha.ad}</strong>) 108 times each morning stabilizes sudden emotional or professional fluctuations.</li>
      <li><strong>Jupiter & Saturn Balance:</strong> Offer yellow flowers or chana dal on Thursdays to strengthen Jupiter's BAV grace, and light a sesame-oil lamp on Saturday evenings to pacify Saturn's transit pressure.</li>
    </ul>
  `;

  const reportHtmlOr = `
    <h4>୧. ଦଶା ଓ ଗୋଚର ସମନ୍ୱୟ ବିଶ୍ଳେଷଣ (${t0.dasha.md} ମହାଦଶା / ${t0.dasha.ad} ଅନ୍ତର୍ଦଶା / ${t0.dasha.pd} ପ୍ରତ୍ୟନ୍ତର ଦଶା)</h4>
    <p><strong>${name}</strong>ଙ୍କ ଜନ୍ମ ରାଶି <strong>${moonOr}</strong> ଏବଂ ଲଗ୍ନ <strong>${lagnaOr}</strong> ଅନୁସାରେ, ବର୍ତ୍ତମାନ <strong>${t0.dasha.md} ମହାଦଶା</strong> ଓ <strong>${t0.dasha.ad} ଅନ୍ତର୍ଦଶା</strong> ଚାଲୁଅଛି, ଏବଂ ${t0.dasha.pdEnd} ପର୍ଯ୍ୟନ୍ତ <strong>${t0.dasha.pd} ପ୍ରତ୍ୟନ୍ତର ଦଶା</strong> ପ୍ରଭାବଶାଳୀ ରହିବ।</p>
    <p>ଜନ୍ମ ଚନ୍ଦ୍ରଙ୍କଠାରୁ ବୃହସ୍ପତି <strong>${t0.housesFromMoon.Jupiter}ମ ଭାବରେ</strong> (ଅଷ୍ଟକବର୍ଗ ବିନ୍ଦୁ: <strong>${t0.jupBAV}/8</strong>) ଏବଂ ଶନି <strong>${t0.housesFromMoon.Saturn}ମ ଭାବରେ</strong> (ବିନ୍ଦୁ: <strong>${t0.satBAV}/8</strong>) ଗୋଚର କରୁଛନ୍ତି। ଅଷ୍ଟକବର୍ଗ ବିନ୍ଦୁ ଓ ବେଧ ବିଚାର ଅନୁଯାୟୀ ଆପଣଙ୍କ ପାଇଁ ସର୍ବୋତ୍ତମ ଶୁଭ ସମୟ ହେଉଛି: <strong>${peakOr}</strong>।</p>

    <h4>୨. ଦାମ୍ପତ୍ୟ ଜୀବନ ଓ ପାରିବାରିକ ଶାନ୍ତି</h4>
    <p>${moonOr} ରାଶିରୁ ୨ୟ, ୫ମ, ୭ମ, ୯ମ କିମ୍ବା ୧୧ଶ ଭାବରେ ବୃହସ୍ପତିଙ୍କ ଶୁଭ ପ୍ରଭାବ ଥିବା ମାସଗୁଡ଼ିକରେ ଦାମ୍ପତ୍ୟ ଜୀବନରେ ମଧୁରତା ଓ ପରିବାରରେ ମାଙ୍ଗଳିକ କାର୍ଯ୍ୟ ଯୋଗ ରହିଛି। ଯେଉଁ ମାସରେ ମଙ୍ଗଳ କିମ୍ବା ଶନିଙ୍କ ଦୃଷ୍ଟି ସପ୍ତମ ଭାବ ଉପରେ ପଡ଼ୁଛି, ସେହି ସମୟରେ ଜୀବନସାଥୀଙ୍କ ସହ ଶାନ୍ତ ଭାବରେ ଆଲୋଚନା କରନ୍ତୁ।</p>

    <h4>୩. କର୍ମକ୍ଷେତ୍ର, ଆର୍ଥିକ ସ୍ଥିତି ଓ ନୂତନ ସୁଯୋଗ</h4>
    <p>ଚାଲୁଥିବା <strong>${t0.dasha.ad} ଅନ୍ତର୍ଦଶା</strong> ଆପଣଙ୍କ କର୍ମକ୍ଷେତ୍ରର ମୂଳ ଦିଗ ନିର୍ଣ୍ଣୟ କରୁଛି। ଚନ୍ଦ୍ରଙ୍କଠାରୁ ୩ୟ, ୬ଷ୍ଠ, ୧୦ମ ଓ ୧୧ଶ ଭାବରେ ସୂର୍ଯ୍ୟ ଓ ମଙ୍ଗଳଙ୍କ ଗୋଚର ସମୟରେ ପଦୋନ୍ନତି, ନୂତନ ପ୍ରକଳ୍ପ ଓ ଆର୍ଥିକ ଲାଭର ପ୍ରବଳ ସୁଯୋଗ ମିଳିବ।</p>

    <h4>୪. ସ୍ୱାସ୍ଥ୍ୟ ଓ ଶାରୀରିକ ଯତ୍ନ</h4>
    <p>ଶନିଙ୍କ ${t0.housesFromMoon.Saturn}ମ ଭାବ ଗୋଚର ଏବଂ ପ୍ରତ୍ୟନ୍ତର ଦଶା ପରିବର୍ତ୍ତନ ସମୟରେ ପାଚନ ତନ୍ତ୍ର, ରକ୍ତଚାପ ଓ ନିଦ୍ରା ପ୍ରତି ବିଶେଷ ଧ୍ୟାନ ଦିଅନ୍ତୁ। ନିୟମିତ ପ୍ରାତଃଭ୍ରମଣ ଓ ସାତ୍ତ୍ୱିକ ଆହାର ଆପଣଙ୍କ ଶକ୍ତି ବଜାୟ ରଖିବ।</p>

    <h4>୫. ଶାସ୍ତ୍ରୀୟ ପ୍ରତିକାର ଓ ଉପାୟ</h4>
    <ul>
      <li><strong>ଅନ୍ତର୍ଦଶା ପତିଙ୍କ ମନ୍ତ୍ର ଜପ:</strong> ପ୍ରତିଦିନ ସକାଳେ ଚାଲୁଥିବା ଅନ୍ତର୍ଦଶା ଗ୍ରହ (<strong>${t0.dasha.ad}</strong>)ଙ୍କ ବୀଜ ମନ୍ତ୍ର ୧୦୮ ଥର ଜପ କରନ୍ତୁ।</li>
      <li><strong>ଗୁରୁବାର ଓ ଶନିବାର ଉପାୟ:</strong> ଗୁରୁବାର ଦିନ ହଳଦୀ ତିଳକ ଧାରଣ କରନ୍ତୁ ଏବଂ ଶନିବାର ସନ୍ଧ୍ୟାରେ ରାଶି ତେଲ ଦୀପ ପ୍ରଜ୍ୱଳନ କରନ୍ତୁ।</li>
    </ul>
  `;

  return { reportHtmlEn, reportHtmlOr };
}

export async function onRequestOptions() {
  return new Response(null, {
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    },
  });
}
