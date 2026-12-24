package cz.nahlas.app;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import java.util.Calendar;

/** Denní připomínka. Po zobrazení, restartu i aktualizaci naplánuje další. */
public class Pripominka extends BroadcastReceiver {
    private static final String KANAL = "pripominka";

    static void naplanuj(Context c) {
        AlarmManager budik = c.getSystemService(AlarmManager.class);
        PendingIntent akce = PendingIntent.getBroadcast(c, 0, new Intent(c, Pripominka.class), PendingIntent.FLAG_IMMUTABLE);
        budik.cancel(akce);
        String cas = c.getSharedPreferences("nahlas", Context.MODE_PRIVATE).getString("cas", "");
        if (cas.isEmpty()) return;
        String[] hm = cas.split(":");
        Calendar kdy = Calendar.getInstance();
        kdy.set(Calendar.HOUR_OF_DAY, Integer.parseInt(hm[0]));
        kdy.set(Calendar.MINUTE, Integer.parseInt(hm[1]));
        kdy.set(Calendar.SECOND, 0);
        if (kdy.getTimeInMillis() <= System.currentTimeMillis()) kdy.add(Calendar.DATE, 1);
        budik.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, kdy.getTimeInMillis(), akce);
    }

    @Override
    public void onReceive(Context c, Intent i) {
        naplanuj(c);
        if (i.getAction() != null) return; // restart nebo aktualizace: jen naplánovat
        NotificationManager m = c.getSystemService(NotificationManager.class);
        m.createNotificationChannel(new NotificationChannel(KANAL, "Denní připomínka", NotificationManager.IMPORTANCE_DEFAULT));
        m.notify(1, new Notification.Builder(c, KANAL)
            .setSmallIcon(R.drawable.oznameni)
            .setContentTitle("Čas mluvit nahlas")
            .setContentText("Dnešní lekce má 10 minut. Špatný den? Stačí dvě.")
            .setContentIntent(PendingIntent.getActivity(c, 0, new Intent(c, MainActivity.class), PendingIntent.FLAG_IMMUTABLE))
            .setAutoCancel(true)
            .build());
    }
}
