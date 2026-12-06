package id.gua.afgan;
public class EqTest {
  static int f=0; static void t(String n,boolean c){ if(!c)f++; System.out.println((c?"ok   ":"FAIL ")+n); }
  public static void main(String[] a){
    float[] rock={5,3,-1,3,5}, flat={0,0,0,0,0}, bass={7,4,0,0,1};
    t("pada titik slider = nilai slider", Math.abs(EqMath.gainAt(60,rock)-5)<1e-4 && Math.abs(EqMath.gainAt(910,rock)+1)<1e-4 && Math.abs(EqMath.gainAt(14000,rock)-5)<1e-4);
    t("di bawah/atas rentang dijepit", EqMath.gainAt(20,rock)==5 && EqMath.gainAt(20000,rock)==5);
    float mid=EqMath.gainAt((float)Math.sqrt(60*230),bass); t("titik tengah log 60-230 = rata-rata (5.5)", Math.abs(mid-5.5f)<1e-3);
    t("flat terdeteksi", EqMath.isFlat(flat) && !EqMath.isFlat(rock) && EqMath.isFlat(new float[]{0.01f,0,0,0,-0.02f}));
    // preamp: boost terbesar 5 dB -> band 60Hz = 0 dB, band 910Hz = -6 dB
    t("level 60Hz Rock = 0 mB", EqMath.levelMb(60,rock,-1500,1500)==0);
    t("level 910Hz Rock = -600 mB", EqMath.levelMb(910,rock,-1500,1500)==-600);
    t("tidak pernah > 0 (anti-clipping)", EqMath.levelMb(100,bass,-1500,1500)<=0 && EqMath.levelMb(14000,bass,-1500,1500)<=0);
    t("dijepit ke rentang perangkat", EqMath.levelMb(910,rock,-300,300)==-300);
    System.out.println(f==0?"ALL PASS":"FAILURES "+f); System.exit(f);
  }
}
