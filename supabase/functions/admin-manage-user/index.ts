import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const cors = {"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type, x-retry-count, traceparent, tracestate, baggage","Access-Control-Allow-Methods":"GET, POST, PUT, PATCH, DELETE, OPTIONS"};
Deno.serve(async (req)=>{
 if(req.method==="OPTIONS") return new Response("ok",{headers:cors});
 try{
  const url=Deno.env.get("SUPABASE_URL")!, anon=Deno.env.get("SUPABASE_ANON_KEY")!, service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const body=await req.json(), action=body.action;
  if(action==="login_by_username"){
   const username=String(body.username||"").toLowerCase().trim(), password=String(body.password||"");
   if(!/^[a-z0-9._-]{3,32}$/.test(username)||!password) throw new Error("Invalid username or password");
   const admin=createClient(url,service);
   const {data:profile,error:profileError}=await admin.from("profiles").select("id,is_active").eq("username",username).maybeSingle();
   if(profileError||!profile||profile.is_active===false) throw new Error("Invalid username or password");
   const {data:userData,error:userError}=await admin.auth.admin.getUserById(profile.id);
   if(userError||!userData.user?.email) throw new Error("Invalid username or password");
   const loginClient=createClient(url,anon);
   const {data:loginData,error:loginError}=await loginClient.auth.signInWithPassword({email:userData.user.email,password});
   if(loginError||!loginData.session) throw new Error("Invalid username or password");
   return Response.json({session:loginData.session},{headers:cors});
  }
  const auth=req.headers.get("Authorization"); if(!auth) throw new Error("Authentication required");
  const caller=createClient(url,anon,{global:{headers:{Authorization:auth}}});
  const {data:{user},error:ue}=await caller.auth.getUser(); if(ue||!user) throw new Error("Invalid session");
  const admin=createClient(url,service);
  if(action==="bootstrap_admin"){
   const {count,error:countError}=await admin.from("profiles").select("id",{count:"exact",head:true}).eq("role","admin");
   if(countError) throw countError;
   if((count||0)>0) throw new Error("An administrator is already configured. Ask the existing admin to create accounts.");
   const username=String(body.username||"").toLowerCase().trim(), full_name=String(body.full_name||"").trim();
   if(!/^[a-z0-9._-]{3,32}$/.test(username)) throw new Error("Username must be 3–32 letters, numbers, dots, _ or -");
   if(!full_name) throw new Error("Enter your full name");
   const {data:created,error}=await admin.from("profiles").upsert({id:user.id,username,full_name,role:"admin",is_active:true},{onConflict:"id"}).select().single();
   if(error) throw error;
   return Response.json({success:true,profile:created},{headers:cors});
  }
  if(action==="update_my_account"){
   const username=String(body.username||"").toLowerCase().trim(), password=String(body.password||"");
   if(!/^[a-z0-9._-]{3,32}$/.test(username)) throw new Error("Username must be 3–32 letters, numbers, dots, _ or -");
   const {error:pe}=await admin.from("profiles").update({username}).eq("id",user.id); if(pe) throw pe;
   if(password){if(password.length<5) throw new Error("Password must be at least 5 characters");const {error}=await admin.auth.admin.updateUserById(user.id,{password});if(error) throw error;}
   return Response.json({success:true},{headers:cors});
  }
  const {data:actor,error:actorError}=await admin.from("profiles").select("id,role,is_active").eq("id",user.id).maybeSingle();
  if(actorError) throw new Error("Admin profile lookup failed: "+actorError.message);
  if(!actor) return new Response(JSON.stringify({error:"No FOOD_CART profile found for the signed-in account. Auth user ID: "+user.id}),{status:403,headers:{...cors,"Content-Type":"application/json"}});
  if(String(actor.role||"").toLowerCase()!=="admin") return new Response(JSON.stringify({error:"This account profile role is '"+String(actor.role)+"', not 'admin'. Sign in with the FOOD_CART admin account."}),{status:403,headers:{...cors,"Content-Type":"application/json"}});
  if(actor.is_active===false) return new Response(JSON.stringify({error:"This admin account is inactive. Enable is_active for this profile."}),{status:403,headers:{...cors,"Content-Type":"application/json"}});
  if(action==="ensure_messenger"){
   const {data:members,error:me}=await admin.from("conversation_members").select("conversation_id,user_id");
   if(me) throw me;
   const existing={};(members||[]).forEach(m=>(existing[m.user_id]??=[]).push(m.conversation_id));
   const {data:people,error:pe}=await admin.from("profiles").select("id,full_name,username,role").in("role",["customer","cook","porter","store_keeper"]);
   if(pe) throw pe;
   let created=0;
   for(const person of people||[]){
    if((existing[person.id]||[]).length) continue;
    const title=(person.full_name||person.username||"Member")+" • "+person.role;
    const {data:conv,error:ce}=await admin.from("conversations").insert({title}).select("id").single();
    if(ce) throw ce;
    const {error:cm}=await admin.from("conversation_members").insert([{conversation_id:conv.id,user_id:user.id},{conversation_id:conv.id,user_id:person.id}]);
    if(cm){await admin.from("conversations").delete().eq("id",conv.id);throw cm;}
    const welcome=person.role==="customer" ? "Namaste! Food Cart mein aapka swagat hai. 🍽️ Order ya menu ki madad ke liye yahin Admin ko message karein." : "Namaste! Food Cart team mein aapka swagat hai. 🙏 Duty ya kaam ki madad ke liye yahin Admin se baat karein.";
    const {error:wm}=await admin.from("messages").insert({conversation_id:conv.id,sender_id:user.id,body:welcome});
    if(wm){await admin.from("conversations").delete().eq("id",conv.id);throw wm;}
    created++;
   }
   return Response.json({success:true,created},{headers:cors});
  }
  if(action==="create"){
   const username=String(body.username||"").toLowerCase().trim();
   const password=String(body.password||"");
   const role=String(body.role||"customer");
   if(!/^[a-z0-9._-]{3,32}$/.test(username)) throw new Error("Username must be 3–32 letters, numbers, dots, _ or -");
   if(password.length<5) throw new Error("Password must be at least 5 characters");
   if(!["customer","cook","porter","store_keeper"].includes(role)) throw new Error("Invalid role");
   const email=username+"@foodcart.local";
   const {data:created,error}=await admin.auth.admin.createUser({email,password,email_confirm:true,user_metadata:{username}});
   if(error) throw error;
   const {error:pe}=await admin.from("profiles").insert({id:created.user.id,username,full_name:String(body.full_name||username),phone:String(body.phone||""),role,avatar_url:body.avatar_url||null});
   if(pe){await admin.auth.admin.deleteUser(created.user.id);throw pe}
   const {data:conv,error:ce}=await admin.from("conversations").insert({title:String(body.full_name||username)+" • "+role}).select("id").single();
   if(ce){await admin.from("profiles").delete().eq("id",created.user.id);await admin.auth.admin.deleteUser(created.user.id);throw ce;}
   const {error:cm}=await admin.from("conversation_members").insert([{conversation_id:conv.id,user_id:user.id},{conversation_id:conv.id,user_id:created.user.id}]);
   if(cm){await admin.from("conversations").delete().eq("id",conv.id);await admin.from("profiles").delete().eq("id",created.user.id);await admin.auth.admin.deleteUser(created.user.id);throw cm;}
   const welcome=role==="customer" ? "Namaste! Food Cart mein aapka swagat hai. 🍽️ Order ya menu ki madad ke liye yahin Admin ko message karein." : "Namaste! Food Cart team mein aapka swagat hai. 🙏 Duty ya kaam ki madad ke liye yahin Admin se baat karein.";
   const {error:wm}=await admin.from("messages").insert({conversation_id:conv.id,sender_id:user.id,body:welcome});
   if(wm){await admin.from("conversations").delete().eq("id",conv.id);await admin.from("profiles").delete().eq("id",created.user.id);await admin.auth.admin.deleteUser(created.user.id);throw wm;}
   return Response.json({success:true,user_id:created.user.id,username,messenger_created:true},{headers:cors});
  }
  if(action==="update_password"){
   const password=String(body.password||""); if(password.length<5) throw new Error("Password must be at least 5 characters");
   const {error}=await admin.auth.admin.updateUserById(body.user_id,{password}); if(error) throw error;
   return Response.json({success:true},{headers:cors});
  }
  if(action==="delete"){
   if(body.user_id===user.id) throw new Error("You cannot delete your own admin account");
   const {error}=await admin.auth.admin.deleteUser(body.user_id); if(error) throw error;
   return Response.json({success:true},{headers:cors});
  }
  throw new Error("Unsupported action");
 }catch(e){return new Response(JSON.stringify({error:e.message||"Request failed"}),{status:400,headers:{...cors,"Content-Type":"application/json"}})}
});
