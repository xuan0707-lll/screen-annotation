const movie=document.querySelector("video");
const url=new URLSearchParams(location.search).get("src");
if(url?.startsWith("file:///"))movie.src=url;
movie.addEventListener("error",()=>{
  document.body.style.cssText="background:#121419;color:#f3f4f7;margin:14vh 10vw;font:17px -apple-system";
  document.body.textContent="这段视频无法播放，请换用兼容的 MP4 文件。";
});
