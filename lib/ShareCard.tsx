import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";

const covers = {
  home:["Pharmaceutical Company in India","Medicines, nutritional supplements and Ayurvedic products"],
  portfolio:["Product Portfolio","Explore products by brand, composition or dosage form"],
  visual:["Visual Aids","Browse product slides and create a presentation"],
  about:["About Us","Our story, values and leadership"],
  company:["Company Information","Our leadership and presence across India"],
  contact:["Contact Us","Product information and business enquiries"],
  privacy:["Privacy Policy","How we handle your information"],
  terms:["Terms & Conditions","Using our website, product information and downloads"],
  cookies:["Cookie Policy","Browser storage and your preferences"],
};
export const keys = Object.keys(covers);

// Pre-render these cards at build time. Social crawlers can use a public PNG
// without loading the website, third-party fonts or a JavaScript application.
export async function shareCard(key:string) {
  if (!Object.hasOwn(covers,key)) return new Response("Not found",{status:404});
  const [heading,detail]=covers[key as keyof typeof covers];
  const logo=await readFile(path.join(process.cwd(),"public","logo.png"));
  return new ImageResponse(
    <div style={{display:"flex",flexDirection:"column",width:1200,height:630,background:"#fff",
      fontFamily:"sans-serif",color:"#062854"}}>
      <div style={{display:"flex",height:205,padding:"0 74px",alignItems:"center",justifyContent:"space-between"}}>
        <img src={"data:image/png;base64,"+logo.toString("base64")} width={324} height={131} alt="" />
        <div style={{display:"flex",alignItems:"center",fontSize:27,fontWeight:700,color:"#007e80",letterSpacing:3}}>
          <div style={{width:52,height:4,background:"#00a69e",marginRight:22}}/> SINCE 1999
        </div>
      </div>
      <div style={{display:"flex",flexDirection:"column",position:"relative",overflow:"hidden",
        height:425,padding:"55px 74px 45px",background:"linear-gradient(112deg, #061f41, #0a3c63)",color:"#fff"}}>
        {Array.from({length:11},(_,i)=><div key={i} style={{display:"flex",position:"absolute",
          width:245+80*i,height:245+80*i,right:-145-40*i,top:-92-40*i,
          border:"2px solid #85ddd62b",borderRadius:"50%"}}/>)}
        <div style={{display:"flex",fontSize:key==="home"?62:78,fontWeight:700,letterSpacing:-2,lineHeight:1.12}}>{heading}</div>
        <div style={{display:"flex",fontSize:32,marginTop:22,color:"#d2e7f7"}}>{detail}</div>
        <div style={{display:"flex",fontSize:27,marginTop:"auto",color:"#83eee0"}}>macronhealthcare.com</div>
      </div>
    </div>, {width:1200,height:630}
  );
}
