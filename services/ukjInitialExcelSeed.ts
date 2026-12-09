// services/ukjInitialExcelSeed.ts
// Dataset Awal Nilai UKJ dari File Excel Admin (6 Sheet: Kelas 7 - Kelas 12)
// Nomor urut Excel diabaikan; pencocokan dilakukan otomatis ke daftar santri SITA (students).

import { Student, UkjSeedStudentRow } from '../types';

type RawRow = [sheetGrade: '7' | '8' | '9' | '10' | '11' | '12', name: string, scores: Record<string, number>, notes?: Record<string, string>];

const RAW_EXCEL_ROWS: RawRow[] = [
  // ===================== KELAS 7 =====================
  ['7', 'ALTAN ABDURRAHMAN GUMILAR', { 'Juz 30': 77 }],
  ['7', 'ARDI RAYYAN ZILDJIAN ADHA', { 'Juz 30': 82 }],
  ['7', 'EZIO KHALIL ZAYYAN', { 'Juz 30': 87 }],
  ['7', 'GHAZAWAN AR RASYID KABATULLAH', { 'Juz 30': 88 }],
  ['7', 'M KHALIF RIDWAN AL KAHFI', { 'Juz 30': 81 }],
  ['7', 'MUHAMAD HABIB ROIS AL WAHID', { 'Juz 30': 84 }],
  ['7', 'MUHAMMAD ADZKA ALFATIH', { 'Juz 30': 87 }],
  ['7', 'MUHAMMAD DZAKY AKHIR', { 'Juz 30': 89, 'Juz 29': 88 }],
  ['7', 'MUHAMMAD FADLAN IQBALULLAH', { 'Juz 30': 87, 'Juz 29': 82 }],
  ['7', 'MUHAMMAD IRSYAD NURRAHIM', { 'Juz 30': 86 }],
  ['7', 'MUHAMMAD LATIF ABDUL RAHMAN', { 'Juz 30': 88 }],
  ['7', 'MUHAMMAD RAYYAN ATHARIZ', { 'Juz 30': 85 }],
  ['7', 'MUHAMMAD SYAMIL UWAIS ASSAJID', { 'Juz 30': 81 }],
  ['7', 'MUHAMMAD ZAIDAN ABDURRAHMAN', { 'Juz 30': 87 }],
  ['7', 'NAUFAL TSAQIB SYAMIL', { 'Juz 30': 79 }],
  ['7', 'PRAWIRA PUTRA GUMILAR', { 'Juz 30': 81 }],
  ['7', 'RAIHAN TSAQIB ARROYAN', { 'Juz 30': 80 }],
  ['7', 'SABQIE RAFIE RABBANI', { 'Juz 30': 82 }],
  ['7', 'ALFIYAH NUR HANIFAH', { 'Juz 30': 86 }],
  ['7', 'FAIHA ASKANA SAKHI', { 'Juz 30': 85 }],
  ['7', 'HUMAIRA RIFANDI', { 'Juz 30': 89 }],
  ['7', 'KIRAN NADHIFA ZETHA PUTRI', { 'Juz 30': 90 }],
  ['7', 'NAURA NADHIFA NUR SYAKILA', { 'Juz 30': 90 }],
  ['7', 'ZIHAN AHWATUN HILMANI', { 'Juz 30': 82 }],

  // ===================== KELAS 8 =====================
  ['8', 'AFKHAR MUHAMAD FIRDAUS NUGRAHA', { 'Juz 30': 88, 'Juz 29': 90, 'Juz 28': 85, 'Juz 27': 88, 'Juz 26': 88, 'Juz 1': 86, 'Juz 2': 94, 'Juz 3': 92 }],
  ['8', 'AHMAD MUKHLIS DZAKI SOPIAN', { 'Juz 30': 89, 'Juz 29': 90, 'Juz 28': 84, 'Juz 27': 85, 'Juz 26': 92 }],
  ['8', 'AKBAR CHAEDAR AL BAIHAQI', { 'Juz 30': 84 }],
  ['8', 'AZZAM RADITYA RUHIYATNA', { 'Juz 30': 70 }],
  ['8', 'DZAKY RAFIF MAULANA', { 'Juz 30': 72 }],
  ['8', 'FAQIH AL FATIH USMAN', { 'Juz 30': 81 }],
  ['8', 'FAUZAN RAFIIANDRA', { 'Juz 30': 80 }],
  ['8', 'FIKRI ABDULLAH MUTTAQIN', { 'Juz 30': 79, 'Juz 29': 82 }],
  ['8', 'HADI NUR RAHARJA', { 'Juz 30': 68 }],
  ['8', 'M.ATTARIZ ZAHRAN CALIEF', { 'Juz 30': 70 }],
  ['8', 'MAHARDIKA RAFA PUTRA SUNJAYA', { 'Juz 30': 79 }],
  ['8', 'MUADZ AL FATH GUNAWAN', { 'Juz 30': 83, 'Juz 29': 82 }],
  ['8', 'MUHAMAD ASEP SRI BAGJA', { 'Juz 30': 80 }],
  ['8', 'MUHAMMAD AKBAR PURNAMA', { 'Juz 30': 70 }],
  ['8', 'MUHAMMAD AZFAR GINANJAR', { 'Juz 30': 86, 'Juz 29': 88 }],
  ['8', 'MUHAMMAD AZFAR HAIKAL HAMDANI', { 'Juz 30': 72 }],
  ['8', 'MUHAMMAD FAIZ ARYA WIJAYA', { 'Juz 30': 88 }],
  ['8', 'MUHAMMAD FATIH AL FAUZI', { 'Juz 30': 79 }],
  ['8', 'MUHAMMAD IDZARUL HAQ', { 'Juz 30': 79, 'Juz 29': 85 }],
  ['8', 'MUHAMMAD RAJIB DARUL FAUZAN', { 'Juz 30': 80 }],
  ['8', 'NARARYA GANENDRA WINATA', { 'Juz 30': 88, 'Juz 29': 82, 'Juz 28': 79 }],
  ['8', 'NARENDRA NARAYANA MARTANDIA', { 'Juz 30': 80, 'Juz 29': 85, 'Juz 28': 82 }],
  ['8', 'RAZKA HAFIDZ KAMIL', { 'Juz 30': 84, 'Juz 29': 80 }],
  ['8', 'RD. MUHAMMAD FATHIR', { 'Juz 30': 82 }],
  ['8', 'SHAQIL ZHAIN MAKKY', { 'Juz 30': 77 }],
  ['8', 'MUHAMMAD TSAQIB ANANDA TSANY', { 'Juz 30': 78 }],
  ['8', 'MARCELLO SETIAWAN', { 'Juz 30': 80 }],
  ['8', 'ALMIRA KANZA AZZAHRA', { 'Juz 30': 80 }],
  ['8', 'ANEZTHA DINORA ALPINA MALIQ', { 'Juz 30': 70 }],
  ['8', 'AQILLA ZAHRA NAFISAH MUHSIN', { 'Juz 30': 84 }],
  ['8', 'ARFA NAILA ARKANA', { 'Juz 30': 82 }],
  ['8', 'ELNAYA ZASKIA FATHIYYAH', { 'Juz 30': 71 }],
  ['8', 'FAIQA WAFIYYA SANDI', { 'Juz 30': 94, 'Juz 29': 81 }],
  ['8', 'FAKHIRAH SHAKILA LABIBAH KOMARA', { 'Juz 30': 80 }],
  ['8', 'FILZAH TSANIA ASFA', { 'Juz 30': 74 }],
  ['8', 'FRIDA NEVIS', { 'Juz 30': 84, 'Juz 29': 70 }],
  ['8', 'KAYYISA ALMEIRA KUSTIAWAN', { 'Juz 30': 86 }],
  ['8', 'LUTHFI NADA FAIRUZ', { 'Juz 30': 82, 'Juz 29': 79 }],
  ['8', 'LUTHFIA SHABIRAH HAFIDZAH', { 'Juz 30': 82 }],
  ['8', 'MESYHA KIRANA PUTRI PERMANA', { 'Juz 30': 84 }],
  ['8', 'N. SYABILA AULIA MULYA', { 'Juz 30': 80, 'Juz 29': 88 }],
  ['8', 'NABILA ALYA RAHMA', { 'Juz 30': 84, 'Juz 29': 85, 'Juz 28': 81 }],
  ['8', 'NAFLA ALYA RAHMADYNA', { 'Juz 30': 89, 'Juz 29': 90, 'Juz 28': 84 }],
  ['8', 'NAIDA PUTRI PERMATA HATI', { 'Juz 30': 70 }],
  ['8', 'NAJWA IBTIHAL TAHIYYAH', { 'Juz 30': 94, 'Juz 29': 89, 'Juz 28': 85, 'Juz 27': 80 }],
  ['8', 'NAZMI NURIL IMAN', { 'Juz 30': 79 }],
  ['8', 'RATU KHANZA MAHESWARI KUSNADI', { 'Juz 30': 70 }],
  ['8', 'RAYYAZ DWIPUTRI FATHUROHMAN', { 'Juz 30': 82 }],
  ['8', 'SANIA QURROTA AYUN', { 'Juz 30': 83, 'Juz 29': 78 }],
  ['8', 'SYAKIRA HURRIYYAH RAMADHANI', { 'Juz 30': 94, 'Juz 29': 89 }],
  ['8', 'SYALFA NAQQIA', { 'Juz 30': 84 }],
  ['8', 'ZAHRA LATISYA NOVIYANTI', { 'Juz 30': 83, 'Juz 29': 70 }],
  ['8', 'NUR RAHMI AZKIA', { 'Juz 30': 82 }],
  ['8', 'SYAHILA HIMMATU ZULFA', { 'Juz 30': 75 }],
  ['8', 'RAIHANA', { 'Juz 30': 78 }],

  // ===================== KELAS 9 =====================
  ['9', 'DZAKI AWWALUL RIZKY EL MUSLIM', { 'Juz 30': 81, 'Juz 29': 82 }],
  ['9', 'DZAKWAN MAHIB MAKARIM', { 'Juz 30': 81, 'Juz 29': 86 }],
  ['9', 'DZIKRI ADZANI AL-KHOLIFI WANDADINATA', { 'Juz 30': 80, 'Juz 29': 79 }],
  ['9', 'FADLI AKBAR GUNAWAN', { 'Juz 30': 83, 'Juz 29': 82, 'Juz 28': 84, 'Juz 27': 87, 'Juz 26': 88, 'Juz 1': 80 }],
  ['9', 'HIDAYAT ALAMSYAH PUTRA', { 'Juz 30': 81 }],
  ['9', 'HIZAM AL ZARNI HASTIAN', { 'Juz 30': 80 }],
  ['9', 'LINGGA KAMIL ALFARISI', { 'Juz 30': 77, 'Juz 29': 77 }],
  ['9', 'MUHAMAD FAWWAZ YAHYA', { 'Juz 30': 79 }],
  ['9', 'MUHAMMAD AKMAL AL NAZMI', { 'Juz 30': 81 }],
  ['9', 'MUHAMMAD FATHAN AULIA RAHMAN', { 'Juz 30': 89, 'Juz 29': 86, 'Juz 28': 96, 'Juz 27': 89, 'Juz 26': 95, 'Juz 1': 88, 'Juz 2': 85, 'Juz 3': 98, 'Juz 4': 98 }],
  ['9', 'RAYHAN BUDI', { 'Juz 30': 80, 'Juz 29': 84 }],
  ['9', 'MUHAMMAD RAKHA MAHARDIKA', { 'Juz 30': 83, 'Juz 29': 92, 'Juz 28': 90, 'Juz 27': 90, 'Juz 26': 89 }],
  ['9', 'NADHIEF AQIEELA MUNANDAR', { 'Juz 30': 81, 'Juz 29': 77, 'Juz 28': 80 }],
  ['9', 'NIZAM ALFARIDZI', { 'Juz 30': 75 }],
  ['9', 'RAKA AKBAR HERDTYA', { 'Juz 30': 86, 'Juz 29': 86 }],
  ['9', 'RAKA APRIYANTO KUSUMA', { 'Juz 30': 82, 'Juz 29': 83, 'Juz 28': 81 }],
  ['9', 'RAMADHAN IBADURROHMAN KHOIRULAZAM', { 'Juz 30': 90, 'Juz 29': 88, 'Juz 28': 84, 'Juz 27': 85, 'Juz 26': 85 }],
  ['9', 'RADIQ MUHAMMAD RAJABI', { 'Juz 30': 82, 'Juz 29': 78 }],
  ['9', 'MUHAMMAD TSAQIF ALPHAREZY', { 'Juz 30': 80 }],
  ['9', 'ARIQ RASYADAN AL FATH', { 'Juz 30': 84, 'Juz 29': 82 }],
  ['9', 'AKHTAR HARIST ANARGYA', { 'Juz 30': 84, 'Juz 29': 80, 'Juz 28': 89, 'Juz 27': 89 }],
  ['9', 'FAAHIM RAZIQI MANIK', { 'Juz 30': 81, 'Juz 29': 84, 'Juz 28': 84, 'Juz 27': 70 }],
  ['9', 'FAROBI RIZKI HARIS PRIYADI', { 'Juz 30': 84, 'Juz 29': 84 }],
  ['9', 'FIZI GHIYATS ALFAFA', { 'Juz 30': 84, 'Juz 29': 70 }],
  ['9', 'JIYAADATUL YUZAKI MAULANA HAMDANI', { 'Juz 30': 84, 'Juz 29': 84, 'Juz 28': 88, 'Juz 27': 88, 'Juz 26': 89 }],
  ['9', 'KHOIRUL ALIF TRISNA MUTTAQIN', { 'Juz 30': 88, 'Juz 29': 89, 'Juz 28': 87, 'Juz 27': 87, 'Juz 26': 86 }],
  ['9', 'MOCHAMMAD FAKHRI PRATAMA', { 'Juz 30': 80, 'Juz 29': 80 }],
  ['9', 'MOHAMMAD HASAN ABQORI', { 'Juz 30': 83, 'Juz 29': 84, 'Juz 28': 79 }],
  ['9', 'MUHAMAD MIRZA GHAISAN', { 'Juz 30': 81, 'Juz 29': 77 }],
  ['9', 'MUHAMAD RIFKY ALGHIFARY', { 'Juz 30': 80 }],
  ['9', 'MUHAMMAD ARZAQ NAWAF', { 'Juz 30': 83 }],
  ['9', 'MUHAMMAD IRSYAD', { 'Juz 30': 78, 'Juz 29': 75 }],
  ['9', 'MUHAMMAD NABIL RAFIF GHAISAN', { 'Juz 30': 70 }],
  ['9', 'RASYA PUTRA KURNIAWAN', { 'Juz 30': 70 }],
  ['9', 'RIZQY AKBAR FIRDAUZ', { 'Juz 30': 82, 'Juz 29': 84 }],
  ['9', 'SHIDQIE PUTRA ARRAYAN', { 'Juz 30': 75 }],
  ['9', 'ADIAFIKA TAZQIA RAMADHANI', { 'Juz 30': 84 }],
  ['9', 'AIRA AZKIANA NUR INSANI', { 'Juz 30': 80, 'Juz 29': 81 }],
  ['9', 'AQILLA SYAFA KHAERUNNISA', { 'Juz 30': 80 }],
  ['9', 'AZKIA PUTRI FAUJI', { 'Juz 30': 90, 'Juz 29': 90, 'Juz 28': 85, 'Juz 27': 89, 'Juz 26': 88 }],
  ['9', 'DEYANA HALWA SETIANA', { 'Juz 30': 79, 'Juz 29': 70 }],
  ['9', 'FRESYLA AURA FARDIAN', { 'Juz 30': 82, 'Juz 29': 79 }],
  ['9', 'HAURA NAZHIFA HAMZAH', { 'Juz 30': 89, 'Juz 29': 81, 'Juz 28': 85 }],
  ['9', 'JESSY AGUSTIN', { 'Juz 30': 81, 'Juz 29': 80 }],
  ['9', 'KALEA AFRINA MARITZA', { 'Juz 30': 90, 'Juz 29': 76 }],
  ['9', 'NAYSA FAZILA AZKIYA', { 'Juz 30': 79, 'Juz 29': 82 }],
  ['9', 'NAYSILLA AULIA FEBRIANI', { 'Juz 30': 87, 'Juz 29': 82 }],
  ['9', 'NENG NURAENI', { 'Juz 30': 82, 'Juz 29': 83 }],
  ['9', 'SAFIRA SAFA AULIA', { 'Juz 30': 90, 'Juz 29': 92, 'Juz 28': 83, 'Juz 27': 88 }],
  ['9', 'SYAKIRA ABINA SYUJA MAULANI', { 'Juz 30': 70 }],
  ['9', 'ZAHRAH AFIFAH', { 'Juz 30': 84, 'Juz 29': 94, 'Juz 28': 89, 'Juz 27': 96, 'Juz 26': 99, 'Juz 1': 100 }],
  ['9', 'Haura Nursaffanah Ramadhani', { 'Juz 30': 81, 'Juz 29': 75, 'Juz 28': 86 }],
  ['9', 'AIRA FATHIYYA RAHMA', { 'Juz 30': 82 }],
  ['9', 'AISHA ZAHARA SUFIYYA', { 'Juz 30': 89, 'Juz 29': 93, 'Juz 28': 87, 'Juz 27': 91, 'Juz 26': 100, 'Juz 1': 98 }],
  ['9', 'AMORA SEPHIANA NOERSYAMSUDIN', { 'Juz 30': 88, 'Juz 29': 85, 'Juz 28': 80, 'Juz 27': 86 }],
  ['9', 'ANISA ALIYAH KOSWARA', { 'Juz 30': 98, 'Juz 29': 98, 'Juz 28': 89, 'Juz 27': 100, 'Juz 26': 99 }],
  ['9', 'JAHRAA HUMAIRA PUTRI PRIYATNA', { 'Juz 30': 84, 'Juz 29': 79 }],
  ['9', 'KHAMISA AMANIYATUL HUSNA', { 'Juz 30': 93, 'Juz 29': 94, 'Juz 28': 84, 'Juz 27': 80, 'Juz 26': 85 }],
  ['9', "MUARAHATI MAFAZA MAULANA MA'MUN", { 'Juz 30': 89, 'Juz 29': 94, 'Juz 28': 87, 'Juz 27': 89, 'Juz 26': 98 }],
  ['9', 'NADIVA RIZKIA', { 'Juz 30': 90, 'Juz 29': 86, 'Juz 28': 88, 'Juz 27': 83, 'Juz 26': 88 }],
  ['9', 'NAISYA AGHNIA MAULANI NUGRAHA', { 'Juz 30': 89, 'Juz 29': 78 }],
  ['9', 'NURSYIFA FAUZIAH SETIAWAN', { 'Juz 30': 86, 'Juz 29': 82 }],
  ['9', 'RAFANDA AURELLIA DZAKHWAN', { 'Juz 30': 86 }],
  ['9', 'RAISYA ATHIFA SALSABILLA', { 'Juz 30': 90, 'Juz 29': 89, 'Juz 28': 83, 'Juz 27': 87 }],
  ['9', 'SILVIA KHAIRUNNISA', { 'Juz 30': 92 }],
  ['9', 'SYIFA RAISYA ALFIYANSYAH', { 'Juz 30': 79 }],
  ['9', 'YASMIN AINUN FADILAH', { 'Juz 30': 98, 'Juz 29': 98, 'Juz 28': 94, 'Juz 27': 100, 'Juz 26': 98 }],

  // ===================== KELAS 10 =====================
  ['10', 'AQILA SHIDQI ANANTA', { 'Juz 30': 93, 'Juz 29': 94, 'Juz 28': 98, 'Juz 27': 94, 'Juz 26': 96, 'Juz 1': 97, 'Juz 2': 97, 'Juz 3': 89, 'Juz 4': 94 }],
  ['10', 'BANYU PRAGIWAKA', { 'Juz 30': 91, 'Juz 29': 97, 'Juz 28': 98, 'Juz 27': 98, 'Juz 26': 99, 'Juz 1': 85, 'Juz 2': 89, 'Juz 3': 96, 'Juz 4': 98, 'Juz 5': 99 }],
  ['10', 'CEF KAMAL NUR RAFFI', { 'Juz 30': 80, 'Juz 29': 84, 'Juz 28': 79 }],
  ['10', 'FAEYZA RAJENDRA ALFARZANI', { 'Juz 30': 88, 'Juz 29': 88, 'Juz 28': 94, 'Juz 27': 90, 'Juz 26': 95 }],
  ['10', 'GHAZI ARKAN FAHLEVI', { 'Juz 30': 85, 'Juz 29': 88, 'Juz 28': 94 }],
  ['10', 'HELMY MUHAMMAD RABBANI', { 'Juz 30': 85, 'Juz 29': 82, 'Juz 28': 84, 'Juz 27': 84 }],
  ['10', 'KHAIRUL AZAM RAMADHAN', { 'Juz 30': 87, 'Juz 29': 88, 'Juz 28': 87, 'Juz 27': 86, 'Juz 26': 90, 'Juz 1': 85, 'Juz 2': 95 }],
  ['10', 'LAZUARDI AZRA MARDIANA', { 'Juz 30': 83, 'Juz 29': 85 }],
  ['10', 'MIFZAL MUHAMMAD NIDAL', { 'Juz 30': 95, 'Juz 29': 89, 'Juz 28': 90, 'Juz 27': 89 }],
  ['10', 'MOCHAMAD RANGGA PRATAMA FIRMANSYAH', { 'Juz 30': 89, 'Juz 29': 94, 'Juz 28': 84, 'Juz 27': 94 }],
  ['10', 'MUHAMAD PAHRI AL GHIPARI', { 'Juz 30': 72 }],
  ['10', 'MUHAMAD WAFI QINTHARA', { 'Juz 30': 83, 'Juz 29': 88, 'Juz 28': 89, 'Juz 27': 90, 'Juz 26': 91, 'Juz 1': 95 }],
  ['10', 'MUHAMMAD FABIAN YAKUB', { 'Juz 30': 86, 'Juz 29': 86, 'Juz 28': 88, 'Juz 27': 80, 'Juz 26': 89 }],
  ['10', 'MUHAMMAD RAZKA IHSAN MAULUD', { 'Juz 30': 84, 'Juz 29': 79, 'Juz 28': 85 }],
  ['10', 'MUHAMMAD RIZKI MUHARAM', { 'Juz 30': 90, 'Juz 29': 89, 'Juz 28': 85, 'Juz 27': 89, 'Juz 26': 87, 'Juz 1': 82 }],
  ['10', 'RIZKY AMAD MAULANA', { 'Juz 30': 80, 'Juz 29': 80 }],
  ['10', 'SHAKIEL ATHAYA JUANSYAH', { 'Juz 30': 90, 'Juz 29': 86, 'Juz 28': 85, 'Juz 27': 90, 'Juz 26': 90 }],
  ['10', 'SIGIT SASIKIRANA', { 'Juz 30': 79, 'Juz 29': 79 }],
  ['10', 'SYUJA MUZZAKY AWALLUDIN HILMANSAH', { 'Juz 30': 79, 'Juz 29': 80 }],
  ['10', 'MUADZ', { 'Juz 30': 89, 'Juz 29': 88, 'Juz 28': 88, 'Juz 27': 85 }],
  ['10', 'ABIZAR NURON AL-KAUTSAR', { 'Juz 30': 85, 'Juz 29': 84 }],
  ['10', 'ALFAN FADLI RAMADHAN', { 'Juz 30': 83, 'Juz 29': 86, 'Juz 28': 89, 'Juz 27': 94, 'Juz 26': 95 }],
  ['10', 'DIHYAH KHALIFA ALMUJTABA', { 'Juz 30': 75, 'Juz 29': 89 }],
  ['10', 'FAHRIE ADHY HARISSA', { 'Juz 30': 85, 'Juz 29': 86 }],
  ['10', 'FAIQ ANANDA GONZALES', { 'Juz 30': 87, 'Juz 29': 88, 'Juz 28': 85 }],
  ['10', 'FAKHRI ABDULLAH MUTTAQIN', { 'Juz 30': 97, 'Juz 29': 98, 'Juz 28': 85, 'Juz 27': 86, 'Juz 26': 97, 'Juz 1': 93, 'Juz 2': 92, 'Juz 3': 100, 'Juz 4': 97 }],
  ['10', 'FASLI FAJAR MUHARAM', { 'Juz 30': 86, 'Juz 29': 84, 'Juz 27': 88 }],
  ['10', 'FATHY NASRULLOH', { 'Juz 30': 81, 'Juz 29': 79 }],
  ['10', 'HAIDAR DZAKY', { 'Juz 30': 90, 'Juz 29': 85, 'Juz 28': 92, 'Juz 27': 92, 'Juz 26': 85, 'Juz 1': 94, 'Juz 2': 92 }],
  ['10', 'HAMKA HERIANSYAH PUTRA', { 'Juz 30': 87, 'Juz 29': 85, 'Juz 28': 84, 'Juz 27': 90, 'Juz 26': 87, 'Juz 1': 86 }],
  ['10', 'IRSYAD SAUQI FATHURRAHMAN', { 'Juz 30': 81, 'Juz 29': 82, 'Juz 28': 84 }],
  ['10', 'M. AUFA SABIQ ISKANDAR', { 'Juz 30': 82, 'Juz 29': 89, 'Juz 28': 82 }],
  ['10', 'MOHAMMAD FAJRIAN RAMDHAN', { 'Juz 30': 84, 'Juz 29': 83 }],
  ['10', 'MUHAMMAD FATHUNA RASYID ALKINDI', { 'Juz 30': 92, 'Juz 29': 95, 'Juz 28': 86, 'Juz 27': 87, 'Juz 26': 94, 'Juz 1': 91 }],
  ['10', 'MUHAMMAD HAFIZH', { 'Juz 30': 87, 'Juz 29': 82, 'Juz 28': 84 }],
  ['10', "MUHAMMAD ZHAFRAN MU'TASHIM", { 'Juz 30': 80, 'Juz 29': 83, 'Juz 28': 84 }],
  ['10', 'MUSTHAFA BILAL AR RAYYAN', { 'Juz 30': 79, 'Juz 29': 77 }],
  ['10', 'NAFIS ARSALAN', { 'Juz 30': 79 }],
  ['10', 'NAZERIL ROSICKY LUBIS', { 'Juz 30': 82, 'Juz 29': 85 }],
  ['10', 'NAZWAN FARID AL HAKIM', { 'Juz 30': 89, 'Juz 29': 90, 'Juz 28': 89, 'Juz 27': 84 }],
  ['10', 'RADITYA BARIQ AL NADHIR', { 'Juz 30': 90, 'Juz 29': 85, 'Juz 28': 84, 'Juz 27': 96, 'Juz 26': 94 }],
  ['10', 'RAIZEL RADITHYA AQILA HELWYN', { 'Juz 30': 86, 'Juz 29': 89, 'Juz 28': 89, 'Juz 27': 88 }],
  ['10', 'SYAFIQ MUHAMMAD AQIL MUQADDAS', { 'Juz 30': 85 }],
  ['10', 'TRIYANA DIMAS PRAYOGA', { 'Juz 30': 83, 'Juz 29': 86 }],
  ['10', 'KAINAN', { 'Juz 30': 79 }],
  ['10', 'SAFIRA LUTHFIANA ZAHRA', { 'Juz 30': 81 }],
  ['10', 'AGHNIA ALTHOFUNNISA', { 'Juz 30': 90, 'Juz 29': 90, 'Juz 28': 86, 'Juz 27': 92, 'Juz 26': 89, 'Juz 1': 85, 'Juz 2': 85 }],
  ['10', 'AIRA SRI HERDIAN', { 'Juz 30': 85, 'Juz 29': 87, 'Juz 28': 79 }],
  ['10', 'AL ZENA DZAKIRA AMELIA', { 'Juz 30': 90, 'Juz 29': 84, 'Juz 28': 79, 'Juz 27': 88, 'Juz 26': 85 }],
  ['10', 'ALIKHA LAZUARDI KHAIRUNNISA', { 'Juz 30': 82, 'Juz 29': 89, 'Juz 28': 80 }],
  ['10', 'ALIFIA LATHIF', { 'Juz 30': 100, 'Juz 29': 86, 'Juz 28': 84, 'Juz 27': 98 }],
  ['10', 'ARINI SAPHIRA DEWI', { 'Juz 30': 88, 'Juz 29': 88, 'Juz 28': 90 }],
  ['10', 'AZKIA NURAJMI', { 'Juz 30': 79, 'Juz 29': 85, 'Juz 28': 81 }],
  ['10', 'CUT KANESHA NINDIYA ISWANDINY', { 'Juz 30': 81 }],
  ['10', 'DZIKRA ULIA THASARWAH BARDUDIN', { 'Juz 30': 70 }],
  ['10', 'FREYA NAFISHA', { 'Juz 30': 88 }],
  ['10', 'HAIFA ILMA ASHIDDIQ', { 'Juz 30': 83 }],
  ['10', 'JILAN HANAN TAQIYYAH', { 'Juz 30': 90, 'Juz 29': 96, 'Juz 28': 82, 'Juz 27': 89, 'Juz 26': 82 }],
  ['10', 'LAVINA AURELIA NADINE', { 'Juz 30': 96, 'Juz 29': 89, 'Juz 28': 98, 'Juz 27': 95, 'Juz 26': 98, 'Juz 1': 98, 'Juz 2': 94, 'Juz 3': 94 }],
  ['10', 'MELIA RATNA NINGRUM', { 'Juz 30': 80, 'Juz 29': 84, 'Juz 28': 79, 'Juz 27': 84 }],
  ['10', 'NAAFILA AURORA APRILIA', { 'Juz 30': 83, 'Juz 29': 79 }],
  ['10', 'NADINE SALSABIL FAKHIRA', { 'Juz 30': 84, 'Juz 29': 80 }],
  ['10', 'RHAINA APRILLANISSA', { 'Juz 30': 80, 'Juz 29': 79, 'Juz 28': 80 }],
  ['10', 'SALSABILA AL KHANZA', { 'Juz 30': 85, 'Juz 29': 82 }],
  ['10', 'SYAKIRA ABIDAH FARID', { 'Juz 30': 89, 'Juz 29': 81, 'Juz 28': 89, 'Juz 27': 88 }],
  ['10', 'TSABITA RAHMANIYA', { 'Juz 30': 80, 'Juz 29': 79 }],
  ['10', 'TSANIYA KIREYSHA KARENTHIA PUTRI', { 'Juz 30': 95, 'Juz 29': 100, 'Juz 28': 87, 'Juz 27': 89 }],
  ['10', 'ZAHRA KHAIRUNNISA HADIANSAH', { 'Juz 30': 88, 'Juz 29': 82 }],
  ['10', 'ZALFA ZUHDIYAH RAHMAN', { 'Juz 30': 89, 'Juz 29': 89, 'Juz 28': 87, 'Juz 27': 91, 'Juz 26': 90 }],
  ['10', 'FEBRIA RAHMAWATI', { 'Juz 30': 85 }],
  ['10', 'ADILLA JELITA PUTRI GUSTIANA', { 'Juz 30': 79 }],
  ['10', 'AGNIA FATINA UZMA', { 'Juz 30': 72 }],
  ['10', 'AISHA MUGHNY NUGRAHA', { 'Juz 30': 94, 'Juz 29': 90, 'Juz 28': 89, 'Juz 27': 80, 'Juz 26': 94, 'Juz 1': 96, 'Juz 2': 91, 'Juz 3': 94 }],
  ['10', 'ALIFA NUR ARRASY PUTRI ALHASANI', { 'Juz 30': 95, 'Juz 29': 95, 'Juz 28': 81, 'Juz 27': 88 }],
  ['10', 'AULIA ALIFATUNNISA', { 'Juz 30': 89, 'Juz 29': 79, 'Juz 28': 79, 'Juz 27': 88 }],
  ['10', 'AZZAHRA NUR ASSYIFA', { 'Juz 30': 92, 'Juz 29': 84, 'Juz 28': 79 }],
  ['10', 'DAVITA AZZAHRA PUTRI', { 'Juz 30': 87, 'Juz 29': 80 }],
  ['10', 'ELKA AULIA ILIYYINA', { 'Juz 30': 81, 'Juz 29': 83 }],
  ['10', 'GHAISA ANANDITA PRASETYO', { 'Juz 30': 90, 'Juz 29': 87 }],
  ['10', 'LIANA DIDI WIJAYA', { 'Juz 30': 86, 'Juz 29': 84 }],
  ['10', 'LIGAR TIGIN PINASTI', { 'Juz 30': 93, 'Juz 29': 93, 'Juz 28': 88, 'Juz 27': 89, 'Juz 26': 95, 'Juz 1': 94, 'Juz 2': 90, 'Juz 3': 91 }],
  ['10', 'MAHARANI AZKIA PRUDENCE', { 'Juz 30': 83, 'Juz 29': 88, 'Juz 28': 82 }],
  ['10', 'NATASHA NAJMI NURHAZIMAH', { 'Juz 30': 89, 'Juz 29': 95, 'Juz 28': 85 }],
  ['10', 'RABIA ALTAFUNNISA', { 'Juz 30': 75, 'Juz 29': 80 }],
  ['10', 'SARAH RAMADANI GUNAWAN', { 'Juz 30': 80, 'Juz 29': 85, 'Juz 28': 86, 'Juz 27': 88 }],
  ['10', 'SHAFIRA ALIFATUL HUSNA', { 'Juz 30': 96, 'Juz 29': 92, 'Juz 28': 88, 'Juz 27': 92, 'Juz 26': 97, 'Juz 1': 95 }],
  ['10', 'SIFA AULIA FAUZIAH', { 'Juz 30': 86, 'Juz 29': 82, 'Juz 28': 81, 'Juz 27': 89 }],
  ['10', 'SYAHIRA AZKA NAFHISA', { 'Juz 30': 95, 'Juz 29': 92, 'Juz 28': 85, 'Juz 27': 87 }],

  // ===================== KELAS 11 =====================
  ['11', 'ADAM RAYYAN MAHENDRA', { 'Juz 26': 89, 'Juz 27': 82, 'Juz 28': 85, 'Juz 29': 82, 'Juz 30': 85, 'Juz 1': 84, 'Juz 2': 79 }],
  ['11', 'ALFAZ ARVA BAIHAQI', { 'Juz 29': 79, 'Juz 30': 81 }],
  ['11', 'DIMAS BAYU NUGRAHA', { 'Juz 26': 85, 'Juz 27': 86, 'Juz 28': 90, 'Juz 29': 89, 'Juz 30': 85 }],
  ['11', 'MAULANA YUSUF', { 'Juz 30': 87 }],
  ['11', 'FALIQ FAZA FAIZULLAH', { 'Juz 28': 89, 'Juz 29': 86, 'Juz 30': 85 }],
  ['11', 'HAYCKAL ARYA BINTANG', { 'Juz 26': 85, 'Juz 27': 90, 'Juz 28': 88, 'Juz 29': 89, 'Juz 30': 85 }],
  ['11', 'MUHAMAD RIJKI PATUROHMAN', { 'Juz 29': 79, 'Juz 30': 79 }],
  ['11', 'MUHAMMAD RASYAD', { 'Juz 28': 84, 'Juz 29': 89, 'Juz 30': 84 }],
  ['11', 'MUHAMMAD SYAMIL RUMI HAKAMI', { 'Juz 28': 82, 'Juz 29': 82, 'Juz 30': 81 }],
  ['11', 'ROFIQ MIFTAH RIZIQ', { 'Juz 29': 92, 'Juz 30': 94, 'Juz 1': 89, 'Juz 2': 85 }],
  ['11', 'SAMSUL ABDUL RAPI ANDALUSI', { 'Juz 26': 87, 'Juz 27': 88, 'Juz 28': 88, 'Juz 29': 83, 'Juz 30': 79, 'Juz 1': 79 }],
  ['11', 'FADHILA AGISNI', { 'Juz 29': 83, 'Juz 30': 79 }],
  ['11', 'KINARA ALUNA SAGITA', { 'Juz 30': 82 }],
  ['11', 'MARSHA DAMARA ALLISYA JABARHARI', { 'Juz 30': 79 }],
  ['11', 'ALIFAH NUR SYAIMA', { 'Juz 29': 88, 'Juz 30': 84 }],
  ['11', 'ANANDYTA NOORAFNI HAFIDZA', { 'Juz 29': 83, 'Juz 30': 80, 'Juz 1': 86 }],
  ['11', 'SHASYA DILA AGUSTINA', { 'Juz 27': 78, 'Juz 28': 75, 'Juz 29': 79, 'Juz 30': 79 }],

  // ===================== KELAS 12 =====================
  ['12', 'AHMAD NASHIRUDIN SHALEH', { 'Juz 25': 92, 'Juz 26': 88, 'Juz 27': 91, 'Juz 28': 92, 'Juz 29': 92, 'Juz 30': 80, 'Juz 1': 94, 'Juz 2': 90, 'Juz 3': 90, 'Juz 4': 89, 'Juz 5': 83, 'Juz 6': 95, 'Juz 7': 90, 'Juz 8': 93, 'Juz 9': 100, 'Juz 10': 92, 'Juz 24': 84 }],
  ['12', 'DAFFA RASENDRIYA ABIDIN', { 'Juz 26': 98, 'Juz 27': 96, 'Juz 28': 93, 'Juz 29': 94, 'Juz 30': 89, 'Juz 1': 98, 'Juz 2': 90, 'Juz 3': 97, 'Juz 4': 96, 'Juz 5': 99 }],
  ['12', 'M.FAWAZ FIRJATULLOH', { 'Juz 29': 77, 'Juz 30': 79 }],
  ['12', 'MUHAMMAD SALMAN ASHIDIQ', { 'Juz 26': 97, 'Juz 27': 93, 'Juz 28': 88, 'Juz 29': 91, 'Juz 30': 85, 'Juz 1': 84, 'Juz 2': 85, 'Juz 3': 95, 'Juz 4': 96, 'Juz 5': 90, 'Juz 6': 95, 'Juz 7': 99, 'Juz 8': 99 }],
  ['12', 'REVA AHMAD KHAIRULLAH', { 'Juz 26': 95, 'Juz 27': 96, 'Juz 28': 90, 'Juz 29': 96, 'Juz 30': 88, 'Juz 1': 95, 'Juz 2': 98, 'Juz 3': 99 }],
  ['12', 'AZHAR ABDUL HAKIM', { 'Juz 27': 85, 'Juz 28': 89, 'Juz 29': 84, 'Juz 30': 80, 'Juz 1': 89, 'Juz 2': 87, 'Juz 3': 84, 'Juz 4': 90 }],
  ['12', 'DZAKWAN ABDUL HAKIM', { 'Juz 26': 92, 'Juz 27': 96, 'Juz 28': 86, 'Juz 29': 97, 'Juz 30': 89, 'Juz 1': 90, 'Juz 2': 90, 'Juz 3': 99, 'Juz 4': 90, 'Juz 5': 87 }],
  ['12', 'HADAD AN NAHDI', { 'Juz 26': 81, 'Juz 27': 92, 'Juz 28': 82, 'Juz 29': 80, 'Juz 30': 82, 'Juz 1': 88 }],
  ['12', 'RADITYA TRI JAYADI', { 'Juz 26': 98, 'Juz 27': 94, 'Juz 28': 85, 'Juz 29': 95, 'Juz 30': 92, 'Juz 1': 92, 'Juz 2': 90, 'Juz 3': 90, 'Juz 4': 100, 'Juz 5': 99, 'Juz 6': 97, 'Juz 7': 100 }],
  ['12', 'NAUFAL SABIQ', { 'Juz 26': 84, 'Juz 27': 81, 'Juz 28': 85, 'Juz 29': 82, 'Juz 30': 80, 'Juz 1': 87 }],
  ['12', 'HILMAN', { 'Juz 26': 88, 'Juz 27': 89, 'Juz 28': 89, 'Juz 29': 80, 'Juz 30': 82, 'Juz 1': 96, 'Juz 2': 90 }],
  ['12', 'RIDHO M SAID', { 'Juz 29': 87, 'Juz 30': 85 }],
  ['12', 'MUHAMMAD AZKAA', { 'Juz 30': 80, 'Juz 1': 84, 'Juz 2': 89 }],
  ['12', 'MUHAMMAD HILAL ARROFI', { 'Juz 29': 85, 'Juz 30': 86 }],
  ['12', 'AMIRAH DHIYA AZZAHRA', { 'Juz 26': 98, 'Juz 27': 98, 'Juz 28': 98, 'Juz 29': 94, 'Juz 30': 95, 'Juz 1': 90, 'Juz 2': 97, 'Juz 3': 89, 'Juz 4': 95, 'Juz 5': 99, 'Juz 6': 90, 'Juz 7': 95, 'Juz 8': 95, 'Juz 9': 93, 'Juz 10': 88, 'Juz 24': 95 }],
  ['12', "CINTAQUETA MAFAZA MA'MUN", { 'Juz 26': 88, 'Juz 27': 80, 'Juz 28': 80, 'Juz 29': 79, 'Juz 30': 88 }, { 'Juz 26': 'Nilai awal Excel: 81/88' }],
  ['12', 'ADELIA OKTAVIANI', { 'Juz 30': 85 }],
  ['12', 'ASSYA AFUZA SOPANDI', { 'Juz 30': 86 }]
];

export const UKJ_INITIAL_EXCEL_SEED: UkjSeedStudentRow[] = RAW_EXCEL_ROWS.map(([sheetGrade, excelName, scoreMap, noteMap]) => ({
  sheetGrade,
  excelName,
  scores: Object.entries(scoreMap).map(([juzLabel, score]) => ({
    juzLabel,
    score,
    note: noteMap?.[juzLabel]
  }))
}));

export function normalizeStudentNameForMatch(name: string): string {
  return String(name || '')
    .toLowerCase()
    .replace(/['’`.,\-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function extractGradeLevel(className?: string): string {
  const c = String(className || '').trim().toUpperCase();
  const numMatch = c.match(/^(\d{1,2})/);
  if (numMatch) return numMatch[1];
  if (c.startsWith('XII')) return '12';
  if (c.startsWith('XI')) return '11';
  if (c.startsWith('X')) return '10';
  if (c.startsWith('IX')) return '9';
  if (c.startsWith('VIII')) return '8';
  if (c.startsWith('VII')) return '7';
  return '';
}

export interface UkjSeedMatchResult {
  seedRow: UkjSeedStudentRow;
  matchedStudent: Student | null;
  matchType: 'exact' | 'fuzzy' | 'unmatched';
}

export function matchUkjSeedToStudents(students: Student[]): UkjSeedMatchResult[] {
  const byExactNorm = new Map<string, Student[]>();
  const byCompactNorm = new Map<string, Student[]>();

  for (const st of students) {
    const norm = normalizeStudentNameForMatch(st.name);
    const compact = norm.replace(/\s+/g, '');
    byExactNorm.set(norm, [...(byExactNorm.get(norm) || []), st]);
    byCompactNorm.set(compact, [...(byCompactNorm.get(compact) || []), st]);
  }

  return UKJ_INITIAL_EXCEL_SEED.map(seedRow => {
    const norm = normalizeStudentNameForMatch(seedRow.excelName);
    const compact = norm.replace(/\s+/g, '');

    const pickByGrade = (list: Student[]): Student => {
      if (list.length === 1) return list[0];
      const sameGrade = list.find(s => extractGradeLevel(s.class) === seedRow.sheetGrade);
      return sameGrade || list[0];
    };

    // 1. Exact normalized match
    const exactList = byExactNorm.get(norm);
    if (exactList && exactList.length > 0) {
      return { seedRow, matchedStudent: pickByGrade(exactList), matchType: 'exact' };
    }

    // 2. Compact (no-space) match (misal ALLEYA AZZAHRA vs ALLEYA AZ ZAHRA, M.FAWAZ vs M FAWAZ)
    const compactList = byCompactNorm.get(compact);
    if (compactList && compactList.length > 0) {
      return { seedRow, matchedStudent: pickByGrade(compactList), matchType: 'exact' };
    }

    // 3. Fuzzy match within same grade level first, then all students (token overlap / prefix)
    const tokens = norm.split(' ').filter(t => t.length >= 2);
    const sameGradeStudents = students.filter(s => extractGradeLevel(s.class) === seedRow.sheetGrade);
    const searchPools = [sameGradeStudents, students];

    for (const pool of searchPools) {
      let best: Student | null = null;
      let bestScore = 0;

      for (const st of pool) {
        const stNorm = normalizeStudentNameForMatch(st.name);
        if (stNorm.includes(norm) || norm.includes(stNorm)) {
          const score = 0.9;
          if (score > bestScore) {
            bestScore = score;
            best = st;
          }
          continue;
        }
        const stTokens = stNorm.split(' ').filter(t => t.length >= 2);
        if (tokens.length > 0 && stTokens.length > 0) {
          const matchedTokens = tokens.filter(t => stTokens.some(stTok => stTok === t || stTok.startsWith(t) || t.startsWith(stTok)));
          const ratio = matchedTokens.length / Math.max(tokens.length, 1);
          if (ratio >= 0.75 && ratio > bestScore) {
            bestScore = ratio;
            best = st;
          }
        }
      }

      if (best && bestScore >= 0.75) {
        return { seedRow, matchedStudent: best, matchType: 'fuzzy' };
      }
    }

    return { seedRow, matchedStudent: null, matchType: 'unmatched' };
  });
}
