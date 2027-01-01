# Chichewa/Nyanja transcription validation

The production hosted Whisper gateway is unchanged. Its standard model has no native Chichewa/Nyanja language token. The first exploratory CPU smoke test runs Meta Omnilingual ASR's 300M CTC v2 via a Sherpa-ONNX INT8 export; it does not use a hosted endpoint or real storyteller audio. Other promising candidates for comparison: [UBC Simba-S](https://huggingface.co/UBC-NLP/Simba-S), [Sunbird SunflowerASR-51](https://huggingface.co/Sunbird/SunflowerASR-51-african-languages). Check weights access, base-model/data licenses and inference resource requirements before integration; the model card benchmark is not a field test. No third-party ASR is enabled by this branch.

## Reproduce the first exploratory smoke test

1. Download the [pinned Google FLEURS](https://huggingface.co/datasets/google/fleurs/tree/70bb2e84b976b7e960aa89f1c648e09c59f894dd/data/ny_mw) `data/ny_mw/test.tsv` and `data/ny_mw/audio/test.tar.gz` (CC BY 4.0, credit Google FLEURS and authors, Conneau et al.). These are read public benchmark sentences, not stories and not a field corpus. The archive has SHA-256 `f7a816ab288f9d6eacc5c37bc5cf587c3a42e6f3114628272b1c45afd33bd21a`.
2. Download the [Sherpa-ONNX export](https://huggingface.co/Edison2ST/sherpa-onnx-omnilingual-asr-1600-languages-ctc-v2/tree/5b5fae1ca6777861e13c4ac9e80b5a10d700ab18) tarball `sherpa-onnx-omnilingual-asr-1600-languages-300M-ctc-v2-int8-2026-02-05.tar.bz2` (SHA-256 `b72bef9be75862684098e722d79fefecf9f10fefd3a0b2950738977b4c6b4147`, upstream [Meta Omnilingual ASR](https://github.com/facebookresearch/omnilingual-asr), Apache-2.0; conversion from [Sherpa-ONNX example](https://github.com/k2-fsa/sherpa-onnx/blob/master/python-api-examples/offline-omnilingual-asr-ctc-v2-decode-files.py)). Extract only `model.int8.onnx` and `tokens.txt` to a local folder. Do not commit audio or weights.
3. In an isolated Python 3.12 environment install `sherpa-onnx==2.0.4 numpy==2.6.0`; ensure `ffmpeg` available. Run:

```sh
python benchmarks/chichewa_smoke.py --model /path/model.int8.onnx --tokens /path/tokens.txt --archive /path/test.tar.gz --tsv /path/test.tsv --limit 12 --out /path/result.json
```

The script uses the first recording for the first 12 distinct sentence IDs in the pinned test TSV. It keeps words in the reference and decoding output, normalizes case, NFC, punctuation and whitespace for edit-distance WER and non-space CER. Report exact sample count, word and character totals, CPU time, model checksums, and empty predictions. Pretraining overlap unknown. A public-read-speech smoke test cannot establish oral storytelling performance, especially chants, speaker overlap, cultural idioms, dialects, and longer recordings. Keep all drafts human-reviewed. The model output is not a translation.

## Field evaluation gate

Collect a held-out, permissioned adult speaker corpus with a fluent human reference, separate consent for any model use, original and derived copies distinguished. Test the same clips with the shortlisted candidates, compare WER/CER, missing/added words, accurate opening cues, local/dialect spelling, cultural meaning, failure and review time, cost, latency, and memory. No school-ready automatic transcription claim before results and independent speaker review. Do not use child voices or private community recordings without separate permission. The [Chichewa Language Data Trust](https://blogs.worldbank.org/en/opendata/teaching-ai-chichewa--how-a-language-data-trust-unlocked-13-000-) requires approval for non-commercial research access and prohibits redistribution/commercial use of the data; no access requested or assumed here.

## Actual exploratory run — 1 January 2027

[Machine-readable result](chichewa-omni-ctc-v2-smoke-20270101.json): 12 public FLEURS test recordings, 212.4 seconds of audio. Local CPU inference 177.86 seconds (about 0.84× audio duration), **57.51% normalized word error rate, 13.66% non-space character error rate, one empty prediction**. This is only an exploratory first-distinct-ID sample on a quantized, unconditioned CTC model; no published or independent field accuracy claim. It is not acceptable as a default educational transcription model. Do not integrate this candidate into production; benchmark Simba-S and SunflowerASR against the same sources where model weights, resource limits and rights permit, and then test held-out, permissioned storytelling. Human native-language review remains mandatory. No paid API, child voice, protected recording or private dataset was used.

## Zambian Nyanja research comparator

Do not conflate a Chichewa model score with Zambia. The [University of Zambia Speech Lab](https://github.com/unza-speech-lab/zambezi-voice) publishes a separate Nyanja read-speech test corpus; its [Interspeech paper](https://www.isca-archive.org/interspeech_2023/sikasote23_interspeech.html) states CC BY-NC-ND 4.0. Use only a standalone noncommercial research diagnostic, without redistributing audio/reference/prediction text, training on test material, or embedding these data in a product. For the pinned [Zambezi Voice Nyanja](https://github.com/unza-speech-lab/zambezi-voice-nyanja/tree/f422cd077188e9c9dfeb311c0c49399d3d1ede7d) `nya/test.tsv` (SHA-256 `2ae15a5c37d602c22a5ca32d19ae64dc877ba3033632da18866677451d2cfc11`, 428 rows), the smoke selects the first six entries from each of two pseudonymous voice groups. Download only those matching WAVs into a local research folder, use the same pinned Omni CTC model, then run:

```sh
python benchmarks/nyanja_zambia_smoke.py --model /path/model.int8.onnx --tokens /path/tokens.txt --tsv /path/test.tsv --audio-dir /path/audio --out /path/results.json
```

The result is aggregate only. The two-voice sample intentionally balances groups and cannot represent Nyanja dialect diversity. Further research: the [fine-tuned Omni CTC 300M v2](https://huggingface.co/ai4good-labyrinth/omniASR-CTC-300M-v2-chichewa) authors report 36.53% WER FLEURS vs 61.93% Zambezi, emphasizing a country/domain-specific holdout. [BuzzASR/nyanja](https://huggingface.co/BuzzASR/nyanja) reports 40.68% WER on FLEURS; no Zambian performance established by that result. Simba-S's base [SeamlessM4T-v2](https://huggingface.co/facebook/seamless-m4t-v2-large) is noncommercial despite Simba-S's card label, so research use only until upstream rights are clear; weight size and CPU/GPU requirements matter. No model provider is enabled by the Zambia UI changes.

Actual two-country diagnostic (same quantized CPU Omni CTC 300M v2 model): Malawi first 12 FLEURS clips 134/233 word edits (57.51% WER), 13.66% CER; Zambia 12 Zambezi Voice clips from 2 voice groups 133/223 word edits (**59.64% WER**), 143/1332 non-space character edits (10.74% CER), zero empty outputs, 173.75 s inference on 193.30 s source audio. [Zambia aggregate result](nyanja-zambia-omni-ctc-v2-smoke-20270101.json). Both fail the release gate. A research-family code is not evidence of equal performance or classroom-safe accuracy. No restricted audio, references or predictions are included in the repository.

### Second actual model: smaller Simba-H, paired test

[UBC-NLP/Simba-H](https://huggingface.co/UBC-NLP/Simba-H/tree/1a4231724b6510c6c8fdb367c839040df152a45a) (94M HuBERT, model card CC BY 4.0; upstream rights still need review) was loaded locally with torch 2.9.1+cpu, Transformers 4.57.6, no custom remote code and weights-only load. We ran the **same** 12 Malawi and 12 Zambia clips, same normalization; all four model/country cells are measured, not pooled. [Result JSON](chichewa-nyanja-simba-h-smoke-20270101.json).

| Candidate | Malawi Chichewa FLEURS (12 clips) | Zambia Nyanja Zambezi Voice (12 clips) |
|---|---:|---:|
| Meta Omni CTC 300M v2 INT8 | 57.51% WER / 13.66% CER | 59.64% WER / 10.74% CER |
| Simba-H 94M CPU | 85.84% WER / 26.71% CER | 48.43% WER / 10.06% CER |

Simba-H uses 73.11 s and 61.60 s inference respectively, excluding loading, and produces no empty outputs on these 24 clips. It improves the Zambia subset's WER but worsens the Malawi subset, so reject both candidates as default educational models. These are small read-speech diagnostic samples, not real storytelling or population accuracy estimates; possible training/test overlap is unverified (Simba-H was trained on SimbaBench, which includes Zambezi). No real user/child audio, source text, restricted data or model weights are distributed. For reproduction, create the local model folder from the pinned model files, with `torch==2.9.1+cpu`, `transformers==4.57.6`, numpy and ffmpeg, and run `benchmarks/bilingual_simba_h.py --model-dir ... --fleurs-archive ... --fleurs-tsv ... --zambia-tsv ... --zambia-audio-dir ... --out ...`. Follow the noncommercial Zambezi research terms. Proceed with a larger, rights-cleared candidate and independent consented adult speech before any ASR integration.
