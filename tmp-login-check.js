
const FC_CONFIG={supabaseUrl:"https://kbxpgdpqinwrkjhfafys.supabase.co",supabaseAnonKey:"sb_publishable_xmLCfzw3k3sX-EJsEREDiQ_QM-ZId5E"};
window.foodCartSupabase=window.supabase.createClient(FC_CONFIG.supabaseUrl,FC_CONFIG.supabaseAnonKey);
const sb=window.foodCartSupabase,$=s=>document.querySelector(s);
function updateClock(){const d=new Date();$("#clock").textContent=d.toLocaleTimeString("en-IN");$("#date").textContent=d.toLocaleDateString("en-GB",{day:"2-digit",month:"2-digit",year:"numeric"})}
updateClock();setInterval(updateClock,1000);
function toast(s){const t=$("#toast");t.textContent=s;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),2500)}
function showLogin(message=""){ $("#appShell").style.display="none";$("#loginScreen").style.display="grid";$("#loginError").textContent=message; }
function showApp(profile){$("#loginScreen").style.display="none";$("#appShell").style.display="block";$("#profileName").textContent=profile.full_name||profile.username||"Food Cart User";$("#roleLabel").textContent=(profile.role||"customer").replace("_"," ").toUpperCase()+" WORKSPACE";$("#cloudBtn").textContent="● Cloud Connected";if(profile.role!=="admin"){$(".heading").textContent=(profile.role||"User").replace("_"," ")+" Dashboard";$("#dashboardNotice").textContent="Aapka login sahi hai. Is role ka alag dashboard agle module mein banega.";document.querySelectorAll("[data-panel]").forEach(x=>x.style.display="none");}else{loadAdminSummary();}}
async function loadAdminSummary(){
 const {data:ps,error}=await sb.from("profiles").select("role,is_active");
 if(error){toast("Dashboard data load nahi hua: "+error.message);return;}
 const active=ps.filter(x=>x.is_active);
 $("#customersValue").textContent=active.filter(x=>x.role==="customer").length;
 $("#staffValue").textContent=active.filter(x=>["cook","porter","store_keeper"].includes(x.role)).length;
 $("#cloudBtn").textContent="● Cloud ON";
}
async function handleSession(session){
 if(!session){showLogin();return;}
 const {data:profile,error}=await sb.from("profiles").select("id,full_name,username,role,is_active,avatar_url").eq("id",session.user.id).maybeSingle();
 if(error||!profile||!profile.is_active){await sb.auth.signOut();showLogin(error?"Profile load error: "+error.message:"Account profile is not active.");return;}
 showApp(profile);
}
$("#loginForm").addEventListener("submit",async e=>{
 e.preventDefault();const btn=$("#loginSubmit");btn.disabled=true;btn.textContent="Signing in…";$("#loginError").textContent="";
 let identity=$("#loginUser").value.trim().toLowerCase();if(identity==="kulprasadherb1965")identity="kulprasadherb1965@gmail.com";else if(!identity.includes("@"))identity=identity+"@foodcart.local";
 const {data,error}=await sb.auth.signInWithPassword({email:identity,password:$("#loginPassword").value});
 btn.disabled=false;btn.textContent="LOGIN";
 if(error){$("#loginError").textContent="Login failed: "+error.message;return;}
 await handleSession(data.session);
});
$("#logoutBtn").onclick=async()=>{await sb.auth.signOut();showLogin("You have been logged out.");};
$("#refreshBtn").onclick=async()=>{const {data}=await sb.auth.getSession();await handleSession(data.session)};
$("#menuBtn").onclick=()=>$("#dropdown").classList.toggle("show");
document.addEventListener("click",e=>{if(!e.target.closest(".menu-wrap"))$("#dropdown").classList.remove("show")});
function navigate(tab){document.querySelectorAll(".nav button").forEach(b=>b.classList.toggle("active",b.dataset.tab===tab));$("#dropdown").classList.remove("show");if(tab==="dashboard")window.scrollTo({top:0,behavior:"smooth"});else toast(tab.charAt(0).toUpperCase()+tab.slice(1)+" module abhi setup ho raha hai");}
document.querySelectorAll(".nav button").forEach(b=>b.onclick=()=>navigate(b.dataset.tab));
document.querySelectorAll("[data-go]").forEach(b=>b.onclick=()=>navigate(b.dataset.go));
document.querySelectorAll("[data-panel]").forEach(b=>b.onclick=()=>navigate(b.dataset.panel));
$("#reportBtn").onclick=()=>toast("PDF report module agle step mein connect hoga");
$("#backupBtn").onclick=()=>toast("Backup module agle step mein banega");
$("#cloudBtn").onclick=()=>toast("Supabase connection active");
sb.auth.onAuthStateChange((_event,session)=>{setTimeout(()=>handleSession(session),0);});
sb.auth.getSession().then(({data})=>handleSession(data.session));
