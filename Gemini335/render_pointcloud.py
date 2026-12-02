from pathlib import Path
import numpy as np
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
w,h,scale,valid,total=map(float,Path('capture_info.txt').read_text().split())
d=np.fromfile('depth_u16.raw',dtype=np.uint16).reshape(int(h),int(w))*scale/1000
with open('DepthPoints.ply') as f:
    while f.readline().strip()!='end_header': pass
    pts=np.loadtxt(f)[:,:3]/1000
fig=plt.figure(figsize=(13,5),facecolor='#f5f7fa')
ax=fig.add_subplot(121)
im=ax.imshow(np.ma.masked_equal(d,0),cmap='turbo',vmin=0,vmax=np.percentile(pts[:,2],98))
ax.set_facecolor('#20252d'); ax.set_title('Depth image (black = no depth)'); ax.set_xlabel('Pixel x'); ax.set_ylabel('Pixel y')
fig.colorbar(im,ax=ax,label='Depth (m)',shrink=.75)
ax=fig.add_subplot(122,projection='3d')
ax.scatter(pts[:,0],pts[:,2],-pts[:,1],c=pts[:,2],cmap='turbo',s=1,alpha=.7)
ax.set_xlabel('X (m)'); ax.set_ylabel('Depth Z (m)'); ax.set_zlabel('Up -Y (m)'); ax.set_title('Captured 3D point cloud')
ax.view_init(elev=20,azim=-65)
fig.suptitle(f'Orbbec Gemini 335Lg | {int(w)} x {int(h)} | {int(valid):,} valid points ({valid/total:.2%})')
fig.tight_layout(); fig.savefig('pointcloud_preview.png',dpi=160)
