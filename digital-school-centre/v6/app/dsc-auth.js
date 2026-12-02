// Shared V6 sign-in helper. Full-name accounts use a stable internal login identity;
// real email accounts continue to use their own email address.
(function(){
  function normalizeIdentifier(value){return String(value||"").trim().normalize("NFKC").toLowerCase()}
  async function authEmailFor(value){
    const normalized=normalizeIdentifier(value);
    if(/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(normalized))return normalized;
    const slug=normalized.normalize("NFKD").replace(/[\\u0300-\\u036f]/g,"").replace(/[^a-z0-9]+/g,".").replace(/^\\.+|\\.+$/g,"").slice(0,36)||"user";
    const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(normalized));
    const hash=[...new Uint8Array(digest)].map(x=>x.toString(16).padStart(2,"0")).join("").slice(0,16);
    return slug+"."+hash+"@login.juniorschoollearninghub.co.ke";
  }
  window.DSC_AUTH={
    authEmailFor,
    displayName(user){return user?.user_metadata?.full_name||user?.email||"Signed in"},
    async signIn(client,identifier,password){
      const email=await authEmailFor(identifier);
      return client.auth.signInWithPassword({email,password});
    },
    async createAccount(client,identifier,password){
      const {data,error}=await client.functions.invoke("create-local-account",{body:{identifier:String(identifier||"").trim(),password}});
      if(error)throw error;
      if(data?.error)throw new Error(data.error);
      if(!data?.authEmail)throw new Error("The account service did not return a login identity.");
      const signed=await client.auth.signInWithPassword({email:data.authEmail,password});
      if(signed.error)throw signed.error;
      return signed;
    }
  };
})();