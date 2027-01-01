#!/usr/bin/env python3
"""Local CPU-only smoke test: public Google FLEURS ny_mw/test speech, not stories.
No request to a hosted ASR service. No story audio or reference text is published.
Provide verified, pinned model+tokens and the local public test archive/TSV.
"""
import argparse, csv, hashlib, json, pathlib, subprocess, tarfile, tempfile, time, unicodedata
from importlib.metadata import version


def normalize(text):
    return " ".join("".join(c if not unicodedata.category(c).startswith("P") else " " for c in unicodedata.normalize("NFC", text).lower()).split())


def distance(a, b):
    prev = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        cur = [i]
        for j, y in enumerate(b, 1):
            cur.append(min(cur[-1]+1, prev[j]+1, prev[j-1]+(x != y)))
        prev = cur
    return prev[-1]


def sha(path):
    with open(path, "rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()


def main():
    import numpy as np
    import sherpa_onnx
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--model",required=True,type=pathlib.Path);p.add_argument("--tokens",required=True,type=pathlib.Path)
    p.add_argument("--archive",required=True,type=pathlib.Path);p.add_argument("--tsv",required=True,type=pathlib.Path)
    p.add_argument("--limit",default=12,type=int);p.add_argument("--out",required=True,type=pathlib.Path)
    args=p.parse_args()
    if not 1<=args.limit<=50: p.error("Choose 1–50 distinct test sentences.")
    rows={}; seen=set()
    with args.tsv.open(encoding="utf-8") as f:
        for row in csv.reader(f,delimiter="\t"):
            if len(row)<4 or row[0] in seen or not row[1].endswith(".wav"): continue
            seen.add(row[0]); rows[row[1]]=(row[0],row[3]);
            if len(rows)>=args.limit: break
    if len(rows)!=args.limit: raise RuntimeError("Insufficient test rows")
    recognizer=sherpa_onnx.OfflineRecognizer.from_omnilingual_asr_ctc(model=str(args.model),tokens=str(args.tokens),num_threads=2,provider="cpu")
    results=[]
    with tempfile.TemporaryDirectory(prefix="pam-asr-clips-") as tmp:
        with tarfile.open(args.archive,mode="r|gz") as archive:
            for member in archive:
                basename=pathlib.PurePosixPath(member.name).name
                if basename not in rows or not member.isfile():continue
                sid, reference=rows[basename]; path=pathlib.Path(tmp)/basename
                # Read only the selected public test file; never extract archive paths.
                with archive.extractfile(member) as f:path.write_bytes(f.read())
                raw=subprocess.check_output(["ffmpeg","-v","error","-i",str(path),"-ac","1","-ar","16000","-f","s16le","-"])
                samples=np.frombuffer(raw,dtype="<i2").astype(np.float32)/32768
                stream=recognizer.create_stream(); stream.accept_waveform(16000,samples)
                start=time.monotonic();recognizer.decode_stream(stream);elapsed=time.monotonic()-start
                hypothesis=normalize(stream.result.text);ref=normalize(reference)
                word_errors=distance(ref.split(),hypothesis.split()); char_errors=distance(ref.replace(" ",""),hypothesis.replace(" ",""))
                results.append({"sentence_id":sid,"filename":basename,"duration_s":round(len(samples)/16000,3),"inference_s":round(elapsed,3),"ref_words":len(ref.split()),"word_errors":word_errors,"ref_chars":len(ref.replace(" ","")),"char_errors":char_errors,"empty_output":not bool(hypothesis)})
                print(f"{len(results)}/{len(rows)}: {basename}, {word_errors}/{len(ref.split())} word errors; {elapsed:.2f}s",flush=True)
                if len(results)==len(rows):break
    if len(results)!=len(rows):raise RuntimeError("Some selected public files were missing")
    result={"source":"google/fleurs ny_mw test (CC BY 4.0)","selection":"first distinct sentence IDs in pinned test TSV; first recording for each ID","caution":"Read speech; small exploratory sample, not oral storytelling or independent field validation; pretraining overlap unknown.","model_sha256":sha(args.model),"tokens_sha256":sha(args.tokens),"tsv_sha256":sha(args.tsv),"dataset_archive_sha256":sha(args.archive),"runtime":f"sherpa-onnx {version('sherpa-onnx')}, CPU 2 threads", "clips":results,"aggregate":{"count":len(results),"wer":sum(r['word_errors'] for r in results)/sum(r['ref_words'] for r in results),"cer":sum(r['char_errors'] for r in results)/sum(r['ref_chars'] for r in results),"audio_seconds":sum(r['duration_s'] for r in results),"inference_seconds":sum(r['inference_s'] for r in results),"empty_outputs":sum(r['empty_output'] for r in results)}}
    args.out.write_text(json.dumps(result,indent=2)+"\n");print(json.dumps(result['aggregate'],indent=2),flush=True)

if __name__=="__main__":main()
