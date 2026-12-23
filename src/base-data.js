async function unpack(data){
 const bytes=Uint8Array.from(atob(data),c=>c.charCodeAt(0))
 const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
 return new Response(stream).json()
}
