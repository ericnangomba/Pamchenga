#!/usr/bin/env python3
"""Research-only, paired CPU diagnostic using Simba-H on the same Malawi and Zambia subsets.
Do not redistribute source audio, reference/hypothesis text, or any dataset derivatives.
The Zambezi Voice paper declares CC BY-NC-ND 4.0; output aggregate error counts only.
Never execute custom remote model code or unpickle arbitrary Python objects.
"""
import argparse,csv,json,pathlib,subprocess,tarfile,tempfile,time
from importlib.metadata import version
from chichewa_smoke import normalize,distance,sha
from nyanja_zambia_smoke import select


def fleurs_rows(tsv):
    rows={};seen=set()
    with tsv.open(encoding='utf8') as f:
        for row in csv.reader(f,delimiter='\t'):
            if len(row)<4 or row[0] in seen or not row[1].endswith('.wav'):continue
            seen.add(row[0]);rows[row[1]]=row[3]
            if len(rows)==12:break
    if len(rows)!=12:raise RuntimeError('Expected the same 12 FLEURS clips')
    return rows


def main():
    import torch,numpy as np
    from transformers import AutoConfig,AutoModelForCTC,AutoProcessor
    p=argparse.ArgumentParser(description=__doc__)
    for arg in ['model-dir','fleurs-archive','fleurs-tsv','zambia-tsv','zambia-audio-dir','out']:p.add_argument('--'+arg,type=pathlib.Path,required=True)
    a=p.parse_args();torch.set_num_threads(2)
    config=AutoConfig.from_pretrained(a.model_dir,local_files_only=True,trust_remote_code=False)
    proc=AutoProcessor.from_pretrained(a.model_dir,local_files_only=True,trust_remote_code=False)
    model=AutoModelForCTC.from_config(config,trust_remote_code=False)
    # Only tensors/allowlisted primitives, never general unpickling of a third-party model.
    state=torch.load(a.model_dir/'pytorch_model.bin',map_location='cpu',weights_only=True)
    model.load_state_dict(state,strict=True);del state;model.eval()
    def evaluate(clips,label):
        agg=dict(count=0,ref_words=0,word_errors=0,ref_chars=0,char_errors=0,audio_seconds=0.,inference_seconds=0.,empty_outputs=0)
        for path,reference in clips:
            raw=subprocess.check_output(['ffmpeg','-v','error','-i',str(path),'-ac','1','-ar','16000','-f','s16le','-']);samples=np.frombuffer(raw,dtype='<i2').astype(np.float32)/32768
            inputs=proc(samples,sampling_rate=16000,return_tensors='pt');start=time.monotonic()
            with torch.inference_mode(): ids=model(**inputs).logits.argmax(-1)
            elapsed=time.monotonic()-start; hyp=normalize(proc.batch_decode(ids)[0]);ref=normalize(reference)
            agg['count']+=1;agg['ref_words']+=len(ref.split());agg['word_errors']+=distance(ref.split(),hyp.split());agg['ref_chars']+=len(ref.replace(' ',''));agg['char_errors']+=distance(ref.replace(' ',''),hyp.replace(' ',''));agg['audio_seconds']+=len(samples)/16000;agg['inference_seconds']+=elapsed;agg['empty_outputs']+=int(not hyp)
            print(f'{label}: {agg["count"]}/12',flush=True)
        if agg['count']!=12:raise RuntimeError('Incomplete paired diagnostic')
        agg['wer']=agg['word_errors']/agg['ref_words'];agg['cer']=agg['char_errors']/agg['ref_chars'];return agg
    with tempfile.TemporaryDirectory(prefix='pam-simba-h-') as tmp:
        refs=fleurs_rows(a.fleurs_tsv);clips=[]
        with tarfile.open(a.fleurs_archive,mode='r|gz') as archive:
            for member in archive:
                name=pathlib.PurePosixPath(member.name).name
                if name not in refs or not member.isfile():continue
                dest=pathlib.Path(tmp)/name
                with archive.extractfile(member) as f:dest.write_bytes(f.read())
                clips.append((dest,refs[name]))
                if len(clips)==12:break
        mw=evaluate(clips,'Malawi FLEURS')
    rows,groups=select(a.zambia_tsv);zm=evaluate([(a.zambia_audio_dir/r['audio_id'],r['sentence']) for r in rows],'Zambia Zambezi Voice')
    result={'model':'UBC-NLP/Simba-H, pinned 1a4231724b6510c6c8fdb367c839040df152a45a','model_sha256':sha(a.model_dir/'pytorch_model.bin'),'model_card_license':'CC BY 4.0; upstream training and base-model terms require review before deployment','runtime':f'torch {version("torch")}, transformers {version("transformers")}, CPU 2 threads','Malawi_FLEURS':mw,'Zambia_Zambezi_Voice':zm,'caveat':'Same small read-speech subsets as first diagnostic; Zambia only two test voice groups; model trained on SimbaBench, test/pretraining overlap not independently checked; no production or storytelling validation. Restricted source retained locally only.','fleurs_tsv_sha256':sha(a.fleurs_tsv),'zambia_tsv_sha256':sha(a.zambia_tsv)}
    a.out.write_text(json.dumps(result,indent=2)+'\n');print(json.dumps({'Malawi':mw,'Zambia':zm},indent=2),flush=True)
if __name__=='__main__':main()
