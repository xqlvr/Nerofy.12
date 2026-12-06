package id.gua.afgan;
public class RangesTest {
  static int fail=0;
  static void eq(String n,long[] got,long[] exp){ boolean ok=(got==null&&exp==null)||(got!=null&&exp!=null&&got[0]==exp[0]&&got[1]==exp[1]); if(!ok){fail++;System.out.println("FAIL "+n+" got="+java.util.Arrays.toString(got));} else System.out.println("ok   "+n);}
  public static void main(String[] a){
    eq("null header",Ranges.parse(null,1000),new long[]{0,999});
    eq("bytes=0-",Ranges.parse("bytes=0-",1000),new long[]{0,999});
    eq("bytes=100-199",Ranges.parse("bytes=100-199",1000),new long[]{100,199});
    eq("end beyond len",Ranges.parse("bytes=900-5000",1000),new long[]{900,999});
    eq("suffix -100",Ranges.parse("bytes=-100",1000),new long[]{900,999});
    eq("suffix > len",Ranges.parse("bytes=-5000",1000),new long[]{0,999});
    eq("start >= len",Ranges.parse("bytes=1000-",1000),null);
    eq("end < start",Ranges.parse("bytes=500-100",1000),null);
    eq("garbage",Ranges.parse("bytes=abc-",1000),null);
    eq("no dash",Ranges.parse("bytes=5",1000),null);
    eq("multi range takes first",Ranges.parse("bytes=0-9, 20-29",1000),new long[]{0,9});
    eq("len 0",Ranges.parse("bytes=0-",0),null);
    eq("negative start",Ranges.parse("bytes=-0",1000),null);
    System.out.println(fail==0?"ALL PASS":"FAILURES: "+fail); System.exit(fail);
  }
}
