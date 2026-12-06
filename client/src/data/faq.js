export const FAQ_CATEGORIES = [
  'All',
  'Uploads & Limits',
  'Privacy & Security',
  'Accounts & Sharing',
];

export function getFaqItems(uploadLimits = { maxFileSizeMb: 100, maxFilesPerUpload: 20 }) {
  const { maxFileSizeMb, maxFilesPerUpload } = uploadLimits;

  return [
    {
      id: 'guest-account-lifetime',
      category: 'Accounts & Sharing',
      featured: true,
      question: 'Is a guest account temporary or permanent?',
      answer: [
        'A guest session is browser-bound and temporary for login access: your session token remains active for 7 days in your current browser.',
        'Because guest accounts have no email or password, clearing browser storage, switching devices, or clicking "Remove Session" means you cannot log back into that guest workspace (though existing public share links keep working until they expire).',
        'To make your workspace permanent and accessible anywhere, click "Upgrade Guest Account" in the sidebar to link an email via OTP or Google Sign-In—all your existing folders and files stay intact.',
      ],
    },
    {
      id: 'no-signup-upload',
      category: 'Accounts & Sharing',
      featured: false,
      question: 'Do I need to sign up before uploading files?',
      answer: [
        'No. FlowFile automatically initializes an instant guest session when you visit or upload, generating share links, QR codes, and File Manager access immediately without registration.',
      ],
    },
    {
      id: 'file-size-limits',
      category: 'Uploads & Limits',
      featured: true,
      question: 'What are the file size and batch upload limits?',
      answer: [
        `You can upload up to ${maxFileSizeMb} MB per file and up to ${maxFilesPerUpload} files in a single upload batch.`,
        'Any standard document, image, video, audio, or archive format is supported except blocked executables and unsafe script types.',
      ],
    },
    {
      id: 'security-scanning',
      category: 'Privacy & Security',
      featured: true,
      question: 'What file types are blocked and how are uploads scanned?',
      answer: [
        'Every upload is automatically inspected before storage for dangerous executable extensions (such as .exe, .dll, .bat, .msi, .ps1, and .jar), spoofed binary headers (Windows PE, Linux ELF, macOS Mach-O), and malware signatures.',
      ],
    },
    {
      id: 'password-and-visibility',
      category: 'Privacy & Security',
      featured: true,
      question: 'Can I password-protect or make my shared files private?',
      answer: [
        'Yes. In the File Manager or Share modal, you can switch any file or folder between Public and Private, or lock it with a custom password.',
        'Visitors must enter the correct password before they can view, preview, or download protected content.',
      ],
    },
    {
      id: 'expiration-and-cleanup',
      category: 'Privacy & Security',
      featured: false,
      question: 'How do link expiration timers and auto-deletion work?',
      answer: [
        'You can set an expiration timer of 1 hour, 24 hours, 7 days, 30 days, or Never expires when uploading or editing a share.',
        'Once expired, share links immediately return a 410 Expired notice and a background cleanup job permanently deletes expired files and folders from both the database and cloud storage.',
      ],
    },
    {
      id: 'in-browser-preview',
      category: 'Uploads & Limits',
      featured: false,
      question: 'Which files can recipients preview in the browser?',
      answer: [
        'Recipients can view images, stream video and audio with seeking support, read PDFs inline, and inspect plain text or source code files directly in the browser without downloading first.',
      ],
    },
    {
      id: 'zip-and-qr',
      category: 'Accounts & Sharing',
      featured: false,
      question: 'How do I download a whole folder or open a link on my phone?',
      answer: [
        'Every shared folder page includes a one-click "Download ZIP" button that streams all active files into a single archive, plus a "QR Code" button you can scan with your phone camera for instant handoff.',
      ],
    },
    {
      id: 'multi-account',
      category: 'Accounts & Sharing',
      featured: false,
      question: 'Can I switch between multiple accounts in the same browser?',
      answer: [
        'Yes. Use "Add account" or the account menu in the sidebar to sign in to multiple accounts or spin up a fresh guest session and switch between them anytime.',
      ],
    },
  ];
}
