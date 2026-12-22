# SNARK — სტუმრის რეჟიმი და კაბინეტის ჩასართავი ბლოკი

**მიმდინარე ვერსია:** `guest-entry.js` — საერთო ბლოკი ყველა ვებრედაქტორისთვის.

პირველ გვერდზე `index.html` და `workspace.html` ის უკვე ჩართულია. რედაქტორის ბარათზე დაწკაპუნება **არ ითხოვს რეგისტრაციას**. `SNARKAccount.isGuest()` ამბობს, შესულია თუ არა მომხმარებელი.

## სხვა გვერდზე ჩართვა

```html
<div id="account-controls"></div>
<script src="/personal-cabinet/guest-entry.js"></script>
<script>SNARKAccount.mount("#account-controls");</script>
```

თუ გვერდი GitHub Pages-ზეა, `/personal-cabinet/...` შესაძლოა სხვა root-ს ნიშნავდეს; გამოიყენეთ შესაბამისი ფარდობითი გზა. `guest-entry.js` ნაგულისხმევად PHP API-ს გვერდის დირექტორიასთან ეძებს; სხვა განლაგებისას მიუთითეთ ატრიბუტი `data-api`:

```html
<script src="./personal-cabinet/guest-entry.js"
        data-api="./personal-cabinet/api/api.php"></script>
```

**შენახვის მცდელობისას:**

```js
function saveToSnarkAccount() {
  if (!SNARKAccount.requireLogin(() => saveToSnarkAccount())) return;
  // აქ რედაქტორის რეალური save API უნდა გამოიძახოთ.
  // save API და ნახაზის ბაიტების შენახვა ჯერ არ არის იმპლემენტირებული.
}
```

მესიჯი სტუმარს უხსნის: „SNARK-ის ანგარიშში შესანახად საჭიროა შესვლა ან რეგისტრაცია, რათა ვიცოდეთ, ვის ეკუთვნის ნახაზი.“ მუშაობა არ იკარგება მხოლოდ დიალოგის გახსნით.

## რეალური შესვლის ჩართვა

არსებული PHP API-ს აქვს `login_google`, მაგრამ **სტატიკური GitHub Pages გვერდი PHP-ს არ ასრულებს**. საჭიროა PHP HTTPS ჰოსტინგი და სწორად დამაგრებული `data-api`. Google შესასვლელად გვერდს უნდა ჰქონდეს Google Identity Services ბიბლიოთეკა და `data-google-client-id` Google OAuth client ID. თუ ეს არ არის გამართული, ღილაკი გამორთულია და **არ იქმნება ყალბი ავტორიზაცია**.

```html
<script src="https://accounts.google.com/gsi/client" async defer></script>
<script src="./personal-cabinet/guest-entry.js"
        data-api="https://YOUR-SERVER.example/personal-cabinet/api/api.php"
        data-google-client-id="YOUR-CLIENT-ID.apps.googleusercontent.com"></script>
```

თუ PHP სხვა origin-ზეა, საჭიროა სერვერზე CORS, cookie, HTTPS და SameSite კონფიგურაციის შეთანხმება; მოცემული კოდი ნაგულისხმევად ერთსა და იმავე origin-ზე ითვალისწინებს მუშაობას. Google-ით შესვლის ფუნქციონირება წარმოებაში ჯერ არ არის შემოწმებული. ჩვეულებრივი email/password login ჯერ არ არის შექმნილი.

**მნიშვნელოვანი საზღვარი:** ეს მოდული იძლევა შესასვლელ/სტუმრის UX-ს და შენახვამდე შესვლის მოთხოვნის საერთო ფუნქციას. SNARK 2D/3D რედაქტორებში რეალური შენახვის მოქმედება მოგვიანებით უნდა მიუერთდეს. `requireLogin` ჯერ **არ არის დაკავშირებული** რედაქტორების ყველა „Save“ ღილაკთან.
