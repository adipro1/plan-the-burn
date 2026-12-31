import os,sys;sys.path[:0]=['/tmp/film/py',os.path.dirname(os.path.abspath(__file__))]
from lib import *; import rocket,time
what=sys.argv[1]
s=reset(1100,700,48); sky(16,200,0.35)
g=link('floor',bmesh.new(),None)
if what=='craft': rocket.craft(); camera(60,(-9,-9,5.5),(0,0,3.8))
elif what=='base': rocket.booster(); camera(50,(-7,-7,-1.2),(0,0,1.6))
elif what=='top': rocket.booster(); camera(50,(-6,-6,37),(0,0,29))
elif what=='all': rocket.booster(); rocket.fairing(); camera(50,(-38,-38,14),(0,0,20)); s.render.resolution_x=600;s.render.resolution_y=1000
t=time.time();render(f'/tmp/film/{what}.png');print(what,time.time()-t)
