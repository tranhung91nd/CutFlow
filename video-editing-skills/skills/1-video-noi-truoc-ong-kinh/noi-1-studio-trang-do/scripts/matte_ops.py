"""Clean the boundary of a retained prop and optionally recover soft hair alpha."""
import cv2
import numpy as np


def box(values, w, h):
    if len(values) != 4:
        raise ValueError("A rectangle requires [x, y, width, height]")
    x, y, bw, bh = map(int, values)
    if x < 0 or y < 0 or bw < 1 or bh < 1 or x+bw > w or y+bh > h:
        raise ValueError(f"Rectangle {values} is outside {w}x{h}")
    return x, y, bw, bh


class Chair:
    def __init__(self, cfg, w, h, reference=None):
        self.crop = box(cfg.get("crop", [0, 0, w, h]), w, h)
        self.w, self.h = w, h
        self.curve = None
        if "outline" not in cfg:
            return
        p = np.array(cfg["outline"], dtype=np.float32)
        if p.ndim != 2 or p.shape[0] < 4 or p.shape[1] != 2 or not np.isfinite(p).all():
            raise ValueError("outline needs at least four clockwise pixel coordinate pairs")
        for _ in range(3):
            a, b = p[:-1], p[1:]
            p = np.concatenate([p[:1], np.stack([.75*a+.25*b, .25*a+.75*b], axis=1).reshape(-1, 2), p[-1:]])
        dist = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]
        length = np.arange(0, dist[-1], max(1.5, w/310))
        if length.size < 4:
            raise ValueError("Chair outline is too short for this image")
        self.curve = np.stack([np.interp(length, dist, p[:,i]) for i in range(2)], axis=1).astype(np.float32)
        tangent = np.gradient(self.curve, axis=0)
        tangent /= np.maximum(1e-5, np.linalg.norm(tangent, axis=1, keepdims=True))
        self.normal = np.stack([tangent[:,1], -tangent[:,0]], axis=1)
        radius = max(8, round(w*.036))
        self.offsets = np.arange(-radius, radius+1, dtype=np.float32)
        self.xmap, self.ymap = [np.ascontiguousarray(self.curve[:,i,None] + self.normal[:,i,None]*self.offsets)
                                for i in range(2)]
        self.template = None
        if "template" in cfg:
            if reference is None:
                raise ValueError("A template box needs a valid referenceFrame")
            x, y, tw, th = box(cfg["template"], w, h)
            self.template = cv2.cvtColor(reference[y:y+th, x:x+tw], cv2.COLOR_BGR2GRAY)
            margin = int(cfg.get("search", max(10, round(w*.05))))
            if margin < 0:
                raise ValueError("Template search margin must be nonnegative")
            self.anchor = x, y
            self.search = max(0,x-margin), max(0,y-margin), min(w,x+tw+margin), min(h,y+th+margin)

    def alpha(self, color, person, key):
        x, y, w, h = self.crop
        result = person.copy()
        if self.curve is None:
            # Guided filtering respects source edges inside the SAM uncertainty band.
            roi = color[y:y+h,x:x+w]
            guide = cv2.cvtColor(roi,cv2.COLOR_BGR2GRAY).astype(np.float32)/255.
            rough = cv2.resize(key,(w,h),interpolation=cv2.INTER_LINEAR).astype(np.float32)/255.
            def mean(a):
                return cv2.blur(a,(9,9))
            mu, mp = mean(guide), mean(rough)
            gain = (mean(guide*rough)-mu*mp)/(mean(guide*guide)-mu*mu+.002)
            refined = np.clip(mean(gain)*guide+mean(mp-gain*mu), 0., 1.)
            win=result[y:y+h,x:x+w]
            np.maximum(win,np.rint(refined*255).astype(np.uint8),out=win)
            return result
        dx = dy = 0
        if self.template is not None:
            sx,sy,ex,ey = self.search
            scene = cv2.cvtColor(color[sy:ey,sx:ex],cv2.COLOR_BGR2GRAY)
            score = cv2.matchTemplate(scene, self.template, cv2.TM_CCOEFF_NORMED)
            _, best, _, pos = cv2.minMaxLoc(score)
            if best > .53:
                dx, dy = sx+pos[0]-self.anchor[0], sy+pos[1]-self.anchor[1]
        mx, my = self.xmap+dx, self.ymap+dy
        strip = cv2.remap(color,mx,my,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE).astype(np.float32)
        delta = strip[:,:-4]-strip[:,4:]
        edges = np.pad(np.linalg.norm(delta,axis=2),((0,0),(2,2)),mode="edge")
        semantic = cv2.remap(key,(mx-x)*key.shape[1]/w,(my-y)*key.shape[0]/h,cv2.INTER_LINEAR).astype(np.float32)/255.
        step = np.pad(semantic[:,:-10]-semantic[:,10:],((0,0),(5,5)),mode="edge")
        cost = cv2.GaussianBlur(np.minimum(edges,105)+13*step,(3,9),.6,sigmaY=1.7)
        cost *= np.where(cv2.remap(person,mx,my,cv2.INTER_LINEAR)>180,.09,1.)
        cost -= .16*self.offsets**2
        best = self.offsets[np.argmax(cost,axis=1)]
        for sigma in (2.3,1.4):
            prior = cv2.GaussianBlur(best[:,None],(1,15),.1,sigmaY=sigma).ravel()
            best = self.offsets[np.argmax(cost-.68*(self.offsets[None,:]-prior[:,None])**2,axis=1)]
        best = cv2.GaussianBlur(best[:,None],(1,7),.1,sigmaY=.82)
        points = self.curve + np.array([dx,dy],np.float32) + self.normal*best
        # Limit blur and fill to the actual backrest bounding box.
        xl,yl = np.maximum(np.floor(points.min(axis=0)).astype(int)-4, [0,0])
        xr,yr = np.minimum(np.ceil(points.max(axis=0)).astype(int)+5, [self.w,self.h])
        if xr <= xl or yr <= yl:
            return result
        shape=np.zeros((yr-yl,xr-xl),np.uint8)
        cv2.fillPoly(shape,[np.rint((points-[xl,yl])*16).astype(np.int32)],255,cv2.LINE_AA,4)
        win=result[yl:yr,xl:xr]
        np.maximum(win,cv2.GaussianBlur(shape,(5,5),.65),out=win)
        return result


def polish_hair(bgr, person, union, roi):
    from pymatting import estimate_alpha_cf
    x, y, w, h = roi
    a = person[y:y+h,x:x+w].astype(np.float64)/255.
    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9,9))
    tri = np.full(a.shape,.5)
    tri[cv2.erode((a>.97).astype(np.uint8),kernel)>0] = 1
    tri[cv2.dilate((a>.025).astype(np.uint8),kernel)==0] = 0
    if not (np.any(tri==0) and np.any(tri==1) and np.any(tri==.5)):
        return
    rgb=cv2.cvtColor(bgr[y:y+h,x:x+w],cv2.COLOR_BGR2RGB)/255.
    d=np.clip(.40*(estimate_alpha_cf(rgb,tri)-a),-.12,.14)
    yy,xx=np.ogrid[:h,:w]
    taper=np.clip(np.minimum(xx,w-1-xx)/14.,0,1)*np.clip(np.minimum(yy,h-1-yy)/14.,0,1)
    win=union[y:y+h,x:x+w]
    # Pixels restored exclusively by the chair should stay opaque.
    taper *= np.clip(1.-4.*np.maximum(0, win.astype(np.float64)/255.-a),0,1)
    win[:] = np.clip(np.rint(win.astype(np.float64)+255*taper*d),0,255).astype(np.uint8)
