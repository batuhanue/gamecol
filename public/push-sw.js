self.addEventListener("push",event=>{
 const {kind,id}=event.data?.json()??{};
 const messages={follow:"Yeni bir takipçin var.",request:"Yeni bir takip isteğin var.",accepted:"Takip isteğin kabul edildi.",like:"Gönderin beğenildi.",comment:"Gönderine yorum yapıldı."};
 event.waitUntil(self.registration.showNotification("Ludex",{body:messages[kind]||"Yeni bir bildirimin var.",tag:id,icon:"/icon.svg"}));
});
self.addEventListener("notificationclick",event=>{
 event.notification.close();
 event.waitUntil(self.clients.openWindow("/?view=journal&bildirim=1"));
});
