const apiUrl = import.meta.env.VITE_API_URL || '';
export const apiEnabled = Boolean(apiUrl);
export async function api<T>(path:string, options:RequestInit = {}):Promise<T>{
  const token=localStorage.getItem('sapphire-token');
  const headers=new Headers(options.headers);
  if(options.body&&!(options.body instanceof FormData)) headers.set('Content-Type','application/json');
  if(token) headers.set('Authorization',`Bearer ${token}`);
  const response=await fetch(`${apiUrl}${path}`,{...options,headers});
  const payload=await response.json().catch(()=>({message:'Unexpected server response.'}));
  if(!response.ok) throw new Error(payload.message||'Request failed.');
  return payload as T;
}
