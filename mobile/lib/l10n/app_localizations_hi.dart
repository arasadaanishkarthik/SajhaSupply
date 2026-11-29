// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for Hindi (`hi`).
class AppLocalizationsHi extends AppLocalizations {
  AppLocalizationsHi([String locale = 'hi']) : super(locale);

  @override
  String get appTitle => 'SajhaSupply';

  @override
  String get loading => 'लोड हो रहा है...';

  @override
  String get retry => 'पुनः प्रयास करें';

  @override
  String get save => 'सहेजें';

  @override
  String get cancel => 'रद्द करें';

  @override
  String get delete => 'हटाएँ';

  @override
  String get edit => 'संपादित करें';

  @override
  String get close => 'बंद करें';

  @override
  String get confirm => 'पुष्टि करें';

  @override
  String get submit => 'जमा करें';

  @override
  String get search => 'खोजें...';

  @override
  String get all => 'सभी';

  @override
  String get back => 'पीछे';

  @override
  String get next => 'आगे';

  @override
  String get signOut => 'साइन आउट';

  @override
  String get signOutConfirm => 'क्या आप वाकई साइन आउट करना चाहते हैं?';

  @override
  String get login => 'साइन इन';

  @override
  String get register => 'खाता बनाएँ';

  @override
  String get language => 'भाषा';

  @override
  String get preferredLanguage => 'पसंदीदा भाषा';

  @override
  String get noData => 'कोई रिकॉर्ड नहीं मिला।';

  @override
  String get errorGeneric => 'कुछ गड़बड़ हो गई। कृपया पुनः प्रयास करें।';

  @override
  String get navOverview => 'अवलोकन';

  @override
  String get navCatalog => 'कैटलॉग';

  @override
  String get navGroups => 'समूह';

  @override
  String get navOrders => 'ऑर्डर';

  @override
  String get navCart => 'कार्ट';

  @override
  String get navProfile => 'प्रोफ़ाइल';

  @override
  String get navInventory => 'इन्वेंटरी';

  @override
  String get navBulkRequests => 'बल्क पूल';

  @override
  String get navDeliveries => 'डिलीवरी';

  @override
  String get navHistory => 'इतिहास';

  @override
  String get navUsers => 'उपयोगकर्ता';

  @override
  String get navOperations => 'संचालन';

  @override
  String get navReports => 'रिपोर्ट';

  @override
  String get roleShopkeeper => 'दुकानदार';

  @override
  String get roleSupplier => 'आपूर्तिकर्ता';

  @override
  String get roleDelivery => 'डिलीवरी पार्टनर';

  @override
  String get roleAdmin => 'एडमिन';

  @override
  String get emailOrUsername => 'ईमेल या यूज़रनेम';

  @override
  String get password => 'पासवर्ड';

  @override
  String get username => 'यूज़रनेम';

  @override
  String get fullName => 'पूरा नाम';

  @override
  String get mobileNumber => 'मोबाइल नंबर';

  @override
  String get emailAddress => 'ईमेल पता';

  @override
  String get forgotPassword => 'पासवर्ड भूल गए?';

  @override
  String get continueWithGoogle => 'Google से जारी रखें';

  @override
  String get completeProfileTitle => 'अपनी प्रोफ़ाइल पूरी करें';

  @override
  String get chooseRoleTitle => 'अपनी भूमिका चुनें';

  @override
  String get shopkeeperRoleDesc =>
      'अपनी दुकान के लिए FMCG सामान खरीदें और सामूहिक समूहों में जुड़ें।';

  @override
  String get supplierRoleDesc =>
      'थोक उत्पाद सूचीबद्ध करें, छूट स्तर तय करें और गाँव की माँग पूरी करें।';

  @override
  String get shopName => 'दुकान का नाम';

  @override
  String get shopType => 'दुकान का प्रकार';

  @override
  String get companyName => 'कंपनी / व्यवसाय का नाम';

  @override
  String get businessType => 'व्यवसाय का प्रकार';

  @override
  String get address => 'पता';

  @override
  String get villageOrCity => 'गाँव / शहर';

  @override
  String get district => 'जिला';

  @override
  String get stateLabel => 'राज्य';

  @override
  String get pinCode => 'पिन कोड';

  @override
  String get gstOptional => 'GSTIN (वैकल्पिक)';

  @override
  String get productCategories => 'आपूर्ति की जाने वाली श्रेणियाँ';

  @override
  String get uploadPhoto => 'प्रोफ़ाइल फ़ोटो अपलोड करें';

  @override
  String get uploadDocs => 'सत्यापन दस्तावेज़ अपलोड करें';

  @override
  String get submitForApproval => 'एडमिन स्वीकृति के लिए जमा करें';

  @override
  String get finishSetup => 'सेटअप पूरा करें';

  @override
  String get pendingApprovalTitle => 'एडमिन सत्यापन लंबित है';

  @override
  String get pendingApprovalDesc =>
      'आपका आपूर्तिकर्ता खाता समीक्षाधीन है। एडमिन स्वीकृति के बाद सभी सुविधाएँ अनलॉक होंगी।';

  @override
  String get checkApprovalStatus => 'स्वीकृति स्थिति जाँचें';

  @override
  String get verifyEmailBanner =>
      'ऑर्डर देने या समूह में जुड़ने के लिए ईमेल सत्यापित करें';

  @override
  String get resendEmail => 'पुनः भेजें';

  @override
  String get refreshStatus => 'मैंने सत्यापित कर लिया';

  @override
  String get addToCart => 'कार्ट में जोड़ें';

  @override
  String get moqLabel => 'MOQ';

  @override
  String get retailLabel => 'खुदरा';

  @override
  String get bulkLabel => 'थोक';

  @override
  String get stockLabel => 'स्टॉक';

  @override
  String get outOfStock => 'स्टॉक समाप्त';

  @override
  String get bulkTiers => 'थोक छूट स्तर';

  @override
  String get reviews => 'समीक्षाएँ';

  @override
  String get writeReview => 'समीक्षा लिखें';

  @override
  String get supplierInfo => 'आपूर्तिकर्ता जानकारी';

  @override
  String get yourCart => 'आपका कार्ट';

  @override
  String get emptyCart => 'आपका कार्ट खाली है';

  @override
  String get clearCart => 'कार्ट खाली करें';

  @override
  String get deliveryMode => 'डिलीवरी मोड';

  @override
  String get directDelivery => 'सीधी डिलीवरी';

  @override
  String get collectionHub => 'संग्रह केंद्र';

  @override
  String get deliveryAddress => 'डिलीवरी पता';

  @override
  String get wholesaleSavings => 'थोक बचत';

  @override
  String get placeOrder => 'ऑर्डर दें';

  @override
  String get collectiveGroups => 'सामूहिक समूह';

  @override
  String get createGroupPool => 'पूल बनाएँ';

  @override
  String get joinPool => 'समूह में जुड़ें';

  @override
  String get withdrawPool => 'बाहर निकलें';

  @override
  String get cancelPool => 'पूल रद्द करें';

  @override
  String get targetLabel => 'लक्ष्य';

  @override
  String get pooledLabel => 'एकत्रित';

  @override
  String get yourShare => 'आपका हिस्सा';

  @override
  String get orderHistory => 'ऑर्डर';

  @override
  String get viewInvoice => 'इनवॉइस';

  @override
  String get cancelOrder => 'ऑर्डर रद्द करें';

  @override
  String get raiseDispute => 'शिकायत दर्ज करें';

  @override
  String get notifications => 'सूचनाएँ';

  @override
  String get markAllRead => 'सभी पठित';

  @override
  String get accept => 'स्वीकार करें';

  @override
  String get reject => 'अस्वीकार करें';

  @override
  String get pack => 'पैक करें';

  @override
  String get dispatch => 'रवाना करें';

  @override
  String get partialFulfill => 'आंशिक पूर्ति';

  @override
  String get assignPartner => 'पार्टनर नियुक्त करें';

  @override
  String get acceptDelivery => 'स्वीकार करें';

  @override
  String get declineDelivery => 'अस्वीकार करें';

  @override
  String get confirmPickup => 'पिकअप पुष्टि';

  @override
  String get markInTransit => 'मार्ग में';

  @override
  String get confirmDelivered => 'डिलीवरी पुष्टि';

  @override
  String get uploadPod => 'POD फ़ोटो अपलोड';

  @override
  String get verifyPartner => 'सत्यापित करें';

  @override
  String get suspendUser => 'निलंबित करें';

  @override
  String get reactivateUser => 'पुनः सक्रिय करें';

  @override
  String get resolveDispute => 'समाधान करें';

  @override
  String get auditLogs => 'ऑडिट लॉग';

  @override
  String get villageHubs => 'ग्राम केंद्र';

  @override
  String get platformSettings => 'प्लेटफ़ॉर्म सेटिंग्स';
}
