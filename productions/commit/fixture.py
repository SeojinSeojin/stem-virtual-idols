"""Reproducible graph evidence, exclusively in disposable repositories."""
import json, os, subprocess, tempfile
from pathlib import Path

def build():
    with tempfile.TemporaryDirectory() as td:
        root = Path(td)
        env = dict(PATH=os.environ['PATH'], HOME=td, GIT_CONFIG_NOSYSTEM='1',
                   GIT_AUTHOR_NAME='STEM POP',GIT_AUTHOR_EMAIL='pop@example.test',
                   GIT_COMMITTER_NAME='STEM POP',GIT_COMMITTER_EMAIL='pop@example.test',
                   GIT_AUTHOR_DATE='2026-12-17T12:00:00Z',GIT_COMMITTER_DATE='2026-12-17T12:00:00Z',
                   GIT_EDITOR='true',LC_ALL='C')
        def git(*args,repo='dev',conflict=False):
            r=subprocess.run(['git',*args],env=env,cwd=root/repo,text=True,capture_output=True)
            assert r.returncode == int(conflict), (args,r.stderr,r.stdout)
            return r.stdout.strip()
        def write(name,text):
            f=root/'dev'/name
            f.parent.mkdir(parents=True,exist_ok=True)
            f.write_text(text+'\n')
        ids,states,parents={},{},{}
        def record(name,repo='dev'):
            seq=git('rev-list','-1','--parents','HEAD',repo=repo).split()
            ids[name]=seq[0][:7]
            parents[ids[name]]=[x[:7] for x in seq[1:]]
        def commit(name,message):
            git('commit','-m',message)
            record(name)
        def snap(name,repo='dev'):
            g=lambda *a:git(*a,repo=repo)
            refs=dict(line.split() for line in g('for-each-ref','--format=%(refname:short) %(objectname:short=7)').splitlines())
            states[name]=dict(head=g('symbolic-ref','--short','HEAD'),refs=refs,
                staged=g('diff','--cached','--name-only').splitlines(),
                unstaged=g('diff','--name-only').splitlines(),tree=g('write-tree'),
                files=g('ls-files','-s').splitlines())
        git('init','--bare','-b','main','origin',repo='.')
        git('clone','origin','dev',repo='.')
        write('tint','white')
        write('notes','v1')
        write('test.sh','test "$(cat tint)" != "" && ! grep -q "^<<<<<<<" tint')
        write('.github/workflows/lights.yml','name: lights\non: [push]\njobs:\n  test:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v4\n      - run: sh test.sh')
        git('add','.')
        commit('root','Stage')
        write('fade','slow')
        git('add','fade')
        commit('A','Fade in')
        git('push','origin','main')
        git('clone','origin','partner',repo='.')
        snap('clone','partner')
        # BOMI's checkout starts before main advances. Independent of YUL's fetch.
        git('clone','origin','duo',repo='.')
        git('switch','-c','feature',repo='duo')
        (root/'duo'/'fade').write_text('soft\n')
        git('commit','-am','Soft fade',repo='duo')
        record('myWork','duo')
        snap('beforePull','duo')
        snap('base')
        git('switch','-c','feature')
        snap('branch')
        for name,file,text in [('B','tint','rose'),('C','fade','fast')]:
            write(file,text)
            git('add',file)
            commit(name,text)
        git('switch','main')
        write('tint','blue')
        git('commit','-am','Blue')
        record('D')
        git('push','origin','main','feature')
        git('fetch','origin',repo='partner')
        git('switch','feature',repo='partner')
        git('commit','--allow-empty','-m','Local cue',repo='partner')
        record('local','partner')
        snap('beforeFetch','partner')
        git('switch','feature')
        write('flash','on')
        write('notes','private')
        git('add','flash')
        snap('add')
        commit('E','Flash')
        snap('commit')
        git('push','origin','feature')
        snap('push')
        remote={x:git('rev-parse',x,repo='origin')[:7] for x in ['main','feature']}
        git('fetch','origin',repo='partner')
        snap('fetch','partner')
        git('remote','set-url','origin','../origin',repo='duo')
        git('pull','--no-rebase','origin','main',repo='duo')
        record('P','duo')
        snap('pull','duo')
        assert (root/'duo'/'fade').read_text().strip()=='soft'
        assert (root/'duo'/'tint').read_text().strip()=='blue'
        git('restore','notes')
        git('switch','main')
        snap('fork')
        git('merge','feature',conflict=True)
        conflict=(root/'dev/tint').read_text()
        write('tint','rose')
        git('add','tint')
        snap('resolved')
        subprocess.run(['sh','test.sh'],cwd=root/'dev',check=True)
        commit('M','Merge feature')
        snap('merge')
        git('switch','-c','squash',ids['D'])
        git('merge','--squash','feature',conflict=True)
        write('tint','rose')
        git('add','tint')
        commit('Q','One light')
        snap('squash')
        git('switch','-c','replay','feature')
        snap('beforeRebase')
        git('rebase','-X','theirs',ids['D'])
        for name,sha in zip(['B2','C2','E2'],git('rev-list','--reverse',ids['D']+'..HEAD').split()):
            ids[name]=sha[:7]
            parents[sha[:7]]=[git('rev-parse',sha+'^')[:7]]
        assert git('diff',ids['E']+'^',ids['E'])==git('diff',ids['E2']+'^',ids['E2'])
        assert git('show',ids['E2']+':flash')=='on'
        snap('rebase')
        git('switch','main')
        for b in ['demo','fix','lights']:
            git('worktree','add','-b',b,'../'+b)
        dirs={b:git('branch','--show-current',repo=b) for b in ['dev','demo','fix','lights']}
        assert len({(root/b/git('rev-parse','--git-common-dir',repo=b)).resolve() for b in dirs})==1
        git('revert','--no-edit',ids['E'])
        record('R')
        snap('revert')
        assert git('diff','--name-status','HEAD^','HEAD')=='D\tflash'
        assert git('show','HEAD:notes')=='v1'
        git('push','origin','main')
        snap('final')
        return dict(ids=ids,parents=parents,states=states,remote=remote,conflict=conflict,worktrees=dirs)

def check(f):
    i,s,g=f['ids'],f['states'],f['parents']
    def walk(n,path):
        assert n not in path
        for p in g[n]: walk(p,path+[n])
    for n in g: walk(n,[])
    for v in s.values(): assert set(v['refs'].values())<=g.keys()
    assert s['clone']['refs']['main']==s['base']['refs']['main']==s['branch']['refs']['feature']
    assert s['add']['staged']==['flash'] and s['commit']['unstaged']==['notes']
    assert s['commit']['tree']==s['add']['tree']
    assert f['remote']['feature']==s['fetch']['refs']['origin/feature']==i['E']
    assert s['fetch']['files']==s['beforeFetch']['files']
    assert s['fetch']['refs']['feature']==s['beforeFetch']['refs']['feature']==i['local']
    assert s['beforePull']['refs']['origin/main']==i['A']
    assert s['beforePull']['head']==s['pull']['head']=='feature'
    assert s['pull']['refs']['origin/main']==f['remote']['main']==i['D']
    assert g[i['myWork']]==g[i['D']]==[i['A']]
    assert g[i['P']]==[i['myWork'],i['D']] and s['pull']['refs']['feature']==i['P']
    assert g[i['M']]==[i['D'],i['E']] and g[i['Q']]==[i['D']]
    assert s['squash']['tree']==s['merge']['tree']==s['rebase']['tree']
    assert s['rebase']['refs']['main']==s['beforeRebase']['refs']['main']
    assert s['rebase']['refs']['feature']==i['E']
    for n,p in zip(['B','C','E'],['D','B2','C2']):
        assert i[n]!=i[n+'2'] and g[i[n+'2']]==[i[p]]
    assert g[i['R']]==[i['M']] and i['E'] in g[i['M']]
    assert len(set(f['worktrees'].values()))==4
    assert '<<<<<<<' in f['conflict']

if __name__=='__main__':
    f=build()
    check(f)
    assert f==build()
    Path('songs/05-git-story/git.json').write_text(json.dumps(f,indent=1)+'\n')
    print(f['ids'])
