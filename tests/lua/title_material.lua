package.path='./src/lua/?.lua;'..package.path
local function control()
    return {alive=true,visible=true,children={},GetChildren=function(self)return self.children end,
        GetChild=function(self,key)return self[key]end,SetVisible=function(self,v)self.visible=v end}
end
local stage=control()
stage.bg=control();stage.logo=control()
local binding={groups={{path={'bg'},parts={{templateIndex=1,nodes=2},{templateIndex=2,nodes=2}}},
    {path={'logo'},parts={{templateIndex=3,nodes=2}}}}}
local fail,skipDestroy,reenter,owner,created=0,false,false,nil,0
local function create(index,mount)
    local root=control();root.parent=mount;root.children={control()};created=created+1
    table.insert(mount.children,root)
    if reenter then reenter=false;owner:request(false)end
    if fail>0 then fail=fail-1;error('attached then threw')end
    return root
end
local function destroy(root)
    if skipDestroy then return true end
    local siblings=root.parent.children
    local keep={}
    for _,other in ipairs(siblings)do if other~=root then keep[#keep+1]=other end end
    root.parent.children=keep;root.alive=false
end
owner=require('abyss_title_material').new(stage,binding,create,destroy)
assert(owner:ready())
owner:request(true);owner:step()
assert(created==2 and not owner:ready() and not stage.bg.visible and not stage.logo.visible)
owner:step()
assert(owner:ready() and created==3 and stage.bg.visible and stage.logo.visible)
owner:step();assert(created==3)
skipDestroy=true
owner:request(false)
assert(not owner:ready() and not stage.bg.visible and #stage.bg:GetChildren()==2)
skipDestroy=false;assert(owner:release() and owner:ready() and #stage.bg:GetChildren()==0 and #stage.logo:GetChildren()==0)
owner:request(true);fail=1;owner:step()
assert(not owner:ready() and #stage.bg:GetChildren()==0)
owner:step();owner:step();assert(owner:ready())
owner:request(false);owner:request(true)
reenter=true;owner:step()
assert(owner:ready() and not owner.wanted and #stage.bg:GetChildren()==0)
owner:request(true);fail=2;owner:step();owner:step()
local ready,why=owner:ready()
assert(not ready and why and #stage.bg:GetChildren()==0 and not stage.logo.visible)
owner:request(false);owner:request(true);owner:step();owner:step()
assert(owner:ready() and created==13)
print('TITLE_MATERIAL_PASS')
