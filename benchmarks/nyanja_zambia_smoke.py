#!/usr/bin/env python3
"""Research-only evaluation on the published Zambezi Voice Nyanja test partition.
Source paper declares CC BY-NC-ND 4.0. Do not bundle, redistribute or commercially
reuse recordings, text or predictions. This script publishes aggregate edit counts only.
Provide local permitted source files; no model/network submission or training.
"""
import argparse, csv, collections, json, pathlib, subprocess, time
from importlib.metadata import version
from chichewa_smoke import normalize, distance, sha


def select(path):
    groups=collections.OrderedDict()
    with path.open(encoding='utf8') as f:
        for row in csv.DictReader(f,delimiter='\t'):
            name=row['audio_id']; parts=name.split('_')
            if len(parts)<4 or not name.endswith('.wav') or pathlib.Path(name).name!=name:raise ValueError('Unexpected audio id')
            groups.setdefault(parts[2],[]).append(row)
    # This release contains two pseudonymous test voice groups. Take the first six
    # rows in TSV order for each, not a random or population-representative sample.
    selected=[r for group in groups.values() for r in group[:6]]
    if len(groups)!=2 or len(selected)!=12:raise ValueError('Expected two groups, 12 selected rows in pinned test manifest')
    return selected,len(groups)


def main():
    import numpy as np, sherpa_onnx
    p=argparse.ArgumentParser(description=__doc__)
    for arg in ['model','tokens','tsv','audio-dir','out']:p.add_argument('--'+arg,type=pathlib.Path,required=True)
    args=p.parse_args();rows,groups=select(args.tsv)
    recog=sherpa_onnx.OfflineRecognizer.from_omnilingual_asr_ctc(model=str(args.model),tokens=str(args.tokens),num_threads=2,provider='cpu')
    aggregate=dict(count=0,ref_words=0,word_errors=0,ref_chars=0,char_errors=0,audio_seconds=0.,inference_seconds=0.,empty_outputs=0)
    for row in rows:
        clip=args.audio_dir/row['audio_id'];raw=subprocess.check_output(['ffmpeg','-v','error','-i',str(clip),'-ac','1','-ar','16000','-f','s16le','-'])
        samples=np.frombuffer(raw,dtype='<i2').astype(np.float32)/32768
        stream=recog.create_stream();stream.accept_waveform(16000,samples);start=time.monotonic();recog.decode_stream(stream);elapsed=time.monotonic()-start
        ref=normalize(row['sentence']);hyp=normalize(stream.result.text)
        aggregate['count']+=1;aggregate['ref_words']+=len(ref.split());aggregate['word_errors']+=distance(ref.split(),hyp.split());aggregate['ref_chars']+=len(ref.replace(' ',''));aggregate['char_errors']+=distance(ref.replace(' ',''),hyp.replace(' ',''));aggregate['audio_seconds']+=len(samples)/16000;aggregate['inference_seconds']+=elapsed;aggregate['empty_outputs']+=int(not hyp)
        print(f"Processed {aggregate['count']}/{len(rows)} without publishing audio/reference/hypothesis",flush=True)
    aggregate['wer']=aggregate['word_errors']/aggregate['ref_words'];aggregate['cer']=aggregate['char_errors']/aggregate['ref_chars']
    result={'source':'University of Zambia Zambezi Voice Nyanja test, pinned f422cd077188e9c9dfeb311c0c49399d3d1ede7d', 'license_note':'Source paper CC BY-NC-ND 4.0. Standalone noncommercial diagnostic only; no recordings, reference/hypothesis text or derivatives in results.', 'selection':'First six rows per each of two test voice groups in pinned test TSV; not representative of Zambia or oral storytelling.', 'test_voice_groups':groups,'tsv_sha256':sha(args.tsv),'model_sha256':sha(args.model),'tokens_sha256':sha(args.tokens),'runtime':f'sherpa-onnx {version("sherpa-onnx")} CPU, 2 threads; unconditioned quantized Meta Omnilingual CTC v2 300M','aggregate':aggregate}
    args.out.write_text(json.dumps(result,indent=2)+'\n');print(json.dumps(aggregate,indent=2),flush=True)
if __name__=='__main__':main()
