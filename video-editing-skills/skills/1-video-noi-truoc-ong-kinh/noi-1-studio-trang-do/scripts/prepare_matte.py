#!/usr/bin/env python3
"""Make a temporally coherent person matte, with optional SAM-selected prop and fine hair detail."""
import argparse
from contextlib import contextmanager, ExitStack
import json
import math
import os
from pathlib import Path
import shutil
import subprocess
import tempfile

from studio_base import stream


@contextmanager
def decoder(path, fmt):
    process = subprocess.Popen(["ffmpeg","-v","error","-nostdin","-i",str(path),"-map","0:v:0",
                                "-fps_mode","passthrough","-f","rawvideo","-pix_fmt",fmt,"-"],
                               stdout=subprocess.PIPE)
    try:
        yield process.stdout
    except BaseException:
        process.terminate()
        raise
    finally:
        process.stdout.close()
        status=process.wait()
    if status:
        raise RuntimeError(f"Decoder exited {status} for {path}")


@contextmanager
def encoder(path, fmt, w, h, fps):
    codec = ["-c:v","ffv1","-pix_fmt","gray"] if fmt=="gray" else [
        "-c:v","libx264","-crf","14","-preset","veryfast","-pix_fmt","yuv420p",
        "-colorspace","smpte170m","-color_range","tv","-movflags","+faststart"]
    p = subprocess.Popen(["ffmpeg","-v","error","-nostdin","-y","-f","rawvideo","-pix_fmt",fmt,
                          "-s",f"{w}x{h}","-framerate",str(fps),"-i","-","-an","-threads","3",*codec,str(path)],
                         stdin=subprocess.PIPE)
    try:
        yield p.stdin
    except BaseException:
        p.terminate()
        raise
    finally:
        try:
            p.stdin.close()
        finally:
            status=p.wait()
    if status:
        raise RuntimeError(f"Encoder exited {status} for {path}")


def infer(cut, dim, weights, alpha_path, color_path, reset, ratio, device):
    import numpy as np
    import torch
    if not weights.is_file():
        raise ValueError(f"Missing trusted RVM TorchScript {weights}; see references/matting.md")
    w,h,fps,n=dim
    if device=="auto":
        device="cuda" if torch.cuda.is_available() else ("mps" if torch.backends.mps.is_available() else "cpu")
    ratio=ratio if ratio is not None else min(1.,480/max(w,h))
    if not 0<ratio<=1:
        raise ValueError("--ratio must be in (0,1]")
    model=torch.jit.load(str(weights),map_location="cpu").eval().to(device)
    print(f"RVM {device}, downsample ratio {ratio:.3f}",flush=True)
    resets={round(s*fps) for s in reset}
    rec=[None]*4
    with ExitStack() as stack, torch.inference_mode():
        rd=stack.enter_context(decoder(cut,"rgb24"))
        wa=stack.enter_context(encoder(alpha_path,"gray",w,h,fps))
        wf=stack.enter_context(encoder(color_path,"rgb24",w,h,fps))
        for i in range(n):
            data=rd.read(w*h*3)
            if len(data)!=w*h*3:
                raise RuntimeError(f"Camera ended at frame {i} / {n}")
            if i in resets:
                rec=[None]*4
            t=torch.from_numpy(np.frombuffer(data,np.uint8).copy().reshape(h,w,3)).permute(2,0,1)[None]
            fgr,pha,*rec=model(t.to(device).float().div_(255.),*rec,ratio)
            wa.write(pha[0,0].clamp(0,1).mul(255).round().byte().cpu().numpy().tobytes())
            wf.write(fgr[0].clamp(0,1).mul(255).round().byte().permute(1,2,0).cpu().numpy().tobytes())


def semantic_keys(cut, td, modeldir, chair, cfg):
    if not modeldir.is_dir():
        raise ValueError(f"Missing SAM 2.1 Tiny Core ML models at {modeldir}; see references/matting.md")
    stride=cfg.get("stride",1)
    if not isinstance(stride,int) or stride<1:
        raise ValueError("stride must be a positive number of input frames")
    point=cfg["point"]
    if len(point)!=2 or not all(0<=v<=1 for v in point):
        raise ValueError("point must be [x,y] normalized to the SAM crop")
    frames=td/"keyframes"
    frames.mkdir()
    x,y,w,h=chair.crop
    vf=f"select='not(mod(n,{stride}))',crop={w}:{h}:{x}:{y}:exact=1,scale=1024:1024"
    subprocess.run(["ffmpeg","-v","error","-nostdin","-i",str(cut),"-vf",vf,"-fps_mode","vfr",
                    "-q:v","3",str(frames/"%08d.jpg")],check=True)
    binary=td/"sam2-chair"
    subprocess.run(["swiftc","-O",str(Path(__file__).with_name("chair_sam2.swift")),"-o",str(binary)],check=True)
    out=td/"keys"
    subprocess.run([str(binary),str(modeldir.resolve()),str(frames),str(out),*map(str,point)],check=True)
    return out,stride


def merge(args, td, dim, person, dest, modeldir):
    import cv2
    import numpy as np
    from matte_ops import Chair, box, polish_hair
    w,h,fps,n=dim
    cv2.setNumThreads(2)
    hair=box(args.hair_box,w,h) if args.hair_box else None
    keys=chair=None
    if args.chair:
        cfg=json.loads(args.chair.read_text())
        if "imageSize" in cfg and list(cfg["imageSize"])!=[w,h]:
            raise ValueError(f"Chair calibration was drawn for {cfg['imageSize']}, cut is {[w,h]}")
        reference=None
        if "template" in cfg:
            num=cfg.get("referenceFrame",0)
            if not isinstance(num,int) or not 0<=num<n:
                raise ValueError("referenceFrame must refer to a frame in the cut input")
            buf=subprocess.check_output(["ffmpeg","-v","error","-ss",str(float(num/fps)),"-i",str(args.cut),
                                        "-frames:v","1","-f","rawvideo","-pix_fmt","bgr24","-"])
            reference=np.frombuffer(buf,np.uint8).reshape(h,w,3)
        chair=Chair(cfg,w,h,reference)
        keys,stride=semantic_keys(args.cut,td,modeldir,chair,cfg)
    with ExitStack() as stack:
        src=stack.enter_context(decoder(args.cut,"bgr24"))
        mask=stack.enter_context(decoder(person,"gray"))
        writer=stack.enter_context(encoder(dest,"gray",w,h,fps))
        for i in range(n):
            data, alpha = src.read(w*h*3), mask.read(w*h)
            if len(data)!=w*h*3 or len(alpha)!=w*h:
                raise RuntimeError(f"Source and alpha are not aligned at frame {i}")
            frame=np.frombuffer(data,np.uint8).reshape(h,w,3)
            raw=np.frombuffer(alpha,np.uint8).reshape(h,w)
            if chair:
                if i%stride==0:
                    file=keys/f"{i//stride+1:08d}.pgm"
                    key=cv2.imread(str(file),cv2.IMREAD_GRAYSCALE)
                    if key is None:
                        raise RuntimeError(f"SAM key missing at frame {i}: {file}")
                union=chair.alpha(frame,raw,key)
            else:
                union=raw.copy()
            if hair:
                polish_hair(frame,raw,union,hair)
            writer.write(union.tobytes())
        # Extra frames in external masks are rejected during metadata validation.


def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--cut",type=Path,required=True,help="Normalized constant-frame-rate source after speech cuts")
    p.add_argument("--out-dir",type=Path,required=True)
    p.add_argument("--model-dir",type=Path,default=os.environ.get("STUDIO_REEL_MODEL_DIR"))
    p.add_argument("--rvm-model",type=Path)
    p.add_argument("--sam-dir",type=Path)
    p.add_argument("--person-mask",type=Path,help="Existing aligned white-on-black person mask; skips RVM")
    p.add_argument("--foreground",type=Path,help="Optional decontaminated color accompanying an existing person mask")
    p.add_argument("--chair",type=Path,help="SAM crop, point and optional contour in JSON; see references/matting.md")
    p.add_argument("--hair-box",type=int,nargs=4,metavar=("X","Y","W","H"))
    p.add_argument("--reset-at",type=float,nargs="+",default=[],help="Cut-timeline seconds to reset recurrent state")
    p.add_argument("--ratio",type=float)
    p.add_argument("--device",choices=["auto","cpu","mps","cuda"],default="auto")
    args=p.parse_args()
    try:
        if args.foreground and not args.person_mask:
            raise ValueError("--foreground requires --person-mask")
        cache=Path(os.environ.get("STUDIO_REEL_CACHE","~/.cache/studio-talking-head-reel")).expanduser()
        root=args.model_dir.expanduser() if args.model_dir else cache/"models"
        rvm=args.rvm_model or root/"rvm"/"rvm_resnet50_fp32.torchscript"
        sam=args.sam_dir or root/"sam2.1-tiny-coreml"
        dim=stream(args.cut)
        if dim[-1]<=0 or not all(math.isfinite(s) and s>=0 for s in args.reset_at):
            raise ValueError("Empty cut or invalid reset time")
        for existing in [args.person_mask,args.foreground]:
            if existing and stream(existing)!=dim:
                raise ValueError(f"Mask/foreground geometry, fps and frame count must match the cut: {existing}")
        args.out_dir.mkdir(parents=True,exist_ok=True)
        if (args.out_dir/"union.mkv").resolve() in {path.resolve() for path in [args.cut,args.person_mask,args.foreground] if path}:
            raise ValueError("Use a separate output folder for existing media")
        with tempfile.TemporaryDirectory(dir=args.out_dir,prefix=".matte-") as folder:
            td=Path(folder)
            person=args.person_mask
            generated=[]
            if person is None:
                person=td/"person.mkv"
                infer(args.cut,dim,rvm,person,td/"foreground.mp4",args.reset_at,args.ratio,args.device)
                generated.extend([person,td/"foreground.mp4"])
            union=td/"union.mkv"
            if args.chair or args.hair_box:
                merge(args,td,dim,person,union,sam)
            elif not args.person_mask:
                os.link(person,union)
            else:
                subprocess.run(["ffmpeg","-v","error","-nostdin","-i",str(person),"-map","0:v:0",
                                "-an","-vf","format=gray","-c:v","ffv1","-fps_mode","passthrough",str(union)],check=True)
            generated.append(union)
            for f in generated:
                if stream(f)!=dim:
                    raise RuntimeError(f"Unexpected frame geometry, count or rate in {f.name}")
            for f in generated:
                f.replace(args.out_dir/f.name)
        print(args.out_dir/"union.mkv")
    except (ValueError,RuntimeError,OSError,KeyError,ImportError,subprocess.CalledProcessError) as e:
        p.exit(1,f"prepare_matte: {e}\n")


if __name__=="__main__":
    main()
