/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  auth, 
  db, 
  signInWithGoogle, 
  handleSignOut, 
  handleFirestoreError, 
  OperationType 
} from './firebase';
import { onAuthStateChanged, User } from 'firebase/auth';
import { collection, doc, onSnapshot, setDoc, getDocs, getDocFromServer, getDoc, deleteDoc, updateDoc } from 'firebase/firestore';
import { 
  Search, 
  Menu, 
  X, 
  LayoutDashboard, 
  PawPrint, 
  Calendar, 
  FileText, 
  Users, 
  Settings, 
  LogOut, 
  Filter, 
  ChevronLeft, 
  ChevronRight,
  MoreHorizontal, 
  Share2, 
  Eye, 
  Plus, 
  MapPin, 
  Clock, 
  CheckCircle2, 
  Key, 
  ShieldCheck, 
  Smartphone, 
  Link as LinkIcon,
  Home,
  Bell,
  Stethoscope,
  Lightbulb,
  CornerDownRight,
  ClipboardList
} from 'lucide-react';
import { View, Animal, BiomedRecord } from './types';

// Mock Data
const MOCK_ANIMALS: Animal[] = [
  {
    id: 'VTS-2039-DOG',
    name: 'Max',
    type: 'Dog',
    breed: 'German Shepherd',
    age: '4 years',
    address: 'Alagbaka, Akure, Ondo State',
    owner: 'John Doe',
    ownerAccess: 'Passcode / OTP enabled',
    image: 'https://images.unsplash.com/photo-1589924691995-400dc9ecc119?w=400&h=400&fit=crop',
    location: 'Akure, Ondo',
    lastVisit: '12 May 2026',
    status: 'Active',
    history: [
      { id: '1', dateTime: '12 May 2026, 10:30 AM', procedure: 'Anti-rabies vaccination and general clinical check.', followUpDate: '12 May 2027' },
      { id: '2', dateTime: '20 May 2026, 2:15 PM', procedure: 'Tick control treatment and skin examination.', followUpDate: '03 June 2026' },
      { id: '3', dateTime: '28 May 2026, 9:00 AM', procedure: 'Routine deworming and weight assessment.', followUpDate: '28 August 2026' },
    ]
  },
  {
    id: 'VTS-2040-CAT',
    name: 'Luna',
    type: 'Cat',
    breed: 'Persian',
    age: '2 years',
    address: 'Ikeja, Lagos State',
    owner: 'Jane Smith',
    ownerAccess: 'Passcode / OTP enabled',
    image: 'https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?w=400&h=400&fit=crop',
    location: 'Ikeja, Lagos',
    lastVisit: '20 May 2026',
    status: 'Active',
    history: []
  },
  {
    id: 'VTS-2041-GOA',
    name: 'Billy',
    type: 'Goat',
    breed: 'Boer Cross',
    age: '1 year',
    address: 'Ibadan, Oyo State',
    owner: 'Mike Brown',
    ownerAccess: 'Passcode / OTP enabled',
    image: 'https://images.unsplash.com/photo-1524024973431-2ad916746881?w=400&h=400&fit=crop',
    location: 'Ibadan, Oyo',
    lastVisit: '28 May 2026',
    status: 'Active',
    history: []
  }
];

export default function App() {
  const [currentView, setCurrentView] = useState<View>(View.LANDING);
  const [selectedAnimal, setSelectedAnimal] = useState<Animal | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isGlobalSearchOpen, setIsGlobalSearchOpen] = useState(false);
  const [globalSearchQuery, setGlobalSearchQuery] = useState('');

  // Real-time Database state
  const [animals, setAnimals] = useState<Animal[]>(MOCK_ANIMALS);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<any>(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);
  const [allUsers, setAllUsers] = useState<any[]>([]);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [fieldSuggestions, setFieldSuggestions] = useState<any[]>([]);

  const isSuperAdmin = !!(currentUser && (currentUser.email === 'doctorhulklimited@gmail.com' || currentUser.email === 'projectpalng@gmail.com'));
  const isApprovedUser = isSuperAdmin || !!(userProfile && userProfile.approved === true);

  // New Protocol Form state bindings
  const [newDateTime, setNewDateTime] = useState('');
  const [newProcedure, setNewProcedure] = useState('');
  const [newFollowUp, setNewFollowUp] = useState('');

  // 1. Observe Authentication changes and user approval profiles
  useEffect(() => {
    let unsubProfile: (() => void) | null = null;

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user);
      
      if (!user) {
        setUserProfile(null);
        setCurrentUser(null);
        setIsAuthLoading(false);
        setAnimals(MOCK_ANIMALS);
        if (unsubProfile) {
          unsubProfile();
          unsubProfile = null;
        }
        return;
      }

      // Establish/Register User Profile in Firestore safely without overriding approval metadata
      const userRef = doc(db, 'users', user.uid);
      try {
        const userSnap = await getDoc(userRef);
        if (!userSnap.exists()) {
          await setDoc(userRef, {
            uid: user.uid,
            email: user.email || '',
            displayName: user.displayName || user.email?.split('@')[0] || 'Unknown User',
            photoURL: user.photoURL || '',
            approved: user.email === 'doctorhulklimited@gmail.com' || user.email === 'projectpalng@gmail.com', // Pre-approve permanent super admin
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
          });
        } else {
          const existingData = userSnap.data();
          await setDoc(userRef, {
            uid: user.uid,
            email: user.email || '',
            displayName: user.displayName || user.email?.split('@')[0] || 'Unknown User',
            photoURL: user.photoURL || '',
            approved: existingData.approved || user.email === 'doctorhulklimited@gmail.com' || user.email === 'projectpalng@gmail.com', // retain existing status
            updatedAt: new Date().toISOString()
          }, { merge: true });
        }
      } catch (err) {
        console.error("Error confirming user profile registration:", err);
      }

      // Live subscription to user profile
      unsubProfile = onSnapshot(userRef, (snapshot) => {
        if (snapshot.exists()) {
          const profile = snapshot.data();
          setUserProfile(profile);
        } else {
          setUserProfile(null);
        }
        setIsAuthLoading(false);
      }, (error) => {
        console.error("Error observing user profile snapshot:", error);
        setIsAuthLoading(false);
      });
    });

    return () => {
      unsubscribe();
      if (unsubProfile) {
        unsubProfile();
      }
    };
  }, []);

  // 2. Observe clinical data & seed database ONLY if the user is APPROVED
  useEffect(() => {
    if (!currentUser || !userProfile || !userProfile.approved) {
      return;
    }

    let unsubAnimals: (() => void) | null = null;

    async function checkAndSubscribe() {
      try {
        const animalsRef = collection(db, 'animals');
        const snapshot = await getDocs(animalsRef);
        if (snapshot.empty) {
          // Seed the empty database with helper profiles
          for (const animal of MOCK_ANIMALS) {
            const animalDoc = doc(db, 'animals', animal.id);
            await setDoc(animalDoc, {
              id: animal.id,
              name: animal.name,
              type: animal.type,
              breed: animal.breed,
              age: animal.age,
              address: animal.address,
              owner: animal.owner,
              ownerAccess: animal.ownerAccess,
              image: animal.image,
              location: animal.location,
              lastVisit: animal.lastVisit,
              status: animal.status,
              createdBy: currentUser.uid,
              createdAt: new Date().toISOString()
            });
            
            for (const record of animal.history) {
              const recordDoc = doc(db, 'animals', animal.id, 'history', record.id);
              await setDoc(recordDoc, {
                id: record.id,
                dateTime: record.dateTime,
                procedure: record.procedure,
                followUpDate: record.followUpDate,
                createdBy: currentUser.uid,
                createdAt: new Date().toISOString()
              });
            }
          }
        }
      } catch (err) {
        console.error("Error seeding Firestore database:", err);
      }

      // Setup real-time animal snapshots
      const animalsCollection = collection(db, 'animals');
      unsubAnimals = onSnapshot(animalsCollection, (snapshot) => {
        const loadedAnimals: Animal[] = [];
        snapshot.forEach((doc) => {
          const data = doc.data();
          loadedAnimals.push({
            id: data.id,
            name: data.name,
            type: data.type,
            breed: data.breed,
            age: data.age || '',
            address: data.address || '',
            owner: data.owner || '',
            ownerAccess: data.ownerAccess || '',
            image: data.image || '',
            location: data.location || '',
            lastVisit: data.lastVisit || '',
            status: data.status || 'Active',
            history: [] // populated by separate details subcollection subscription
          });
        });
        setAnimals(loadedAnimals);
      }, (error) => {
        handleFirestoreError(error, OperationType.GET, 'animals');
      });
    }

    checkAndSubscribe();

    return () => {
      if (unsubAnimals) {
        unsubAnimals();
      }
    };
  }, [currentUser, userProfile?.approved]);

  // 3. For Super Admin: Subscribe to all signed-in users for approval controls
  useEffect(() => {
    if (!currentUser || (currentUser.email !== 'doctorhulklimited@gmail.com' && currentUser.email !== 'projectpalng@gmail.com')) {
      setAllUsers([]);
      return;
    }

    const usersRef = collection(db, 'users');
    const unsubUsers = onSnapshot(usersRef, (snapshot) => {
      const usersList: any[] = [];
      snapshot.forEach((doc) => {
        usersList.push(doc.data());
      });
      // Sort users: awaiting approvals first, then alphabetical or relative
      usersList.sort((a, b) => {
        if (a.approved === b.approved) return (a.email || '').localeCompare(b.email || '');
        return a.approved ? 1 : -1;
      });
      setAllUsers(usersList);
    }, (error) => {
      console.error("Error monitoring users collection:", error);
    });

    return () => unsubUsers();
  }, [currentUser]);

  // 4. Real-time details subscription for the selected animal history
  useEffect(() => {
    if (!selectedAnimal || !currentUser || !userProfile || !userProfile.approved) return;
    
    const historyRef = collection(db, 'animals', selectedAnimal.id, 'history');
    const unsubHistory = onSnapshot(historyRef, (snapshot) => {
      const records: BiomedRecord[] = [];
      snapshot.forEach((doc) => {
        records.push(doc.data() as BiomedRecord);
      });
      
      // Update the active detail state
      setSelectedAnimal(prev => prev && prev.id === selectedAnimal.id ? { ...prev, history: records } : prev);
      
      // Synchronize in the main patients index state
      setAnimals(prev => prev.map(anim => 
        anim.id === selectedAnimal.id ? { ...anim, history: records } : anim
      ));
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, `animals/${selectedAnimal.id}/history`);
    });

    return () => unsubHistory();
  }, [selectedAnimal?.id, currentUser, userProfile?.approved]);

  // 5. Subscription for system-wide notifications & practitioner suggestions
  useEffect(() => {
    if (!currentUser || !isApprovedUser) {
      setNotifications([]);
      setFieldSuggestions([]);
      return;
    }

    const notificationsRef = collection(db, 'notifications');
    const unsubNotifications = onSnapshot(notificationsRef, (snapshot) => {
      const list: any[] = [];
      snapshot.forEach((doc) => {
        list.push({ ...doc.data(), id: doc.id });
      });
      // Sort: newest first
      list.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
      setNotifications(list);
    }, (error) => {
      console.error("Error monitoring notifications:", error);
    });

    const suggestionsRef = collection(db, 'fieldSuggestions');
    const unsubSuggestions = onSnapshot(suggestionsRef, (snapshot) => {
      const list: any[] = [];
      snapshot.forEach((doc) => {
        list.push({ ...doc.data(), id: doc.id });
      });
      // Sort: newest first
      list.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
      setFieldSuggestions(list);
    }, (error) => {
      console.error("Error monitoring field suggestions:", error);
    });

    return () => {
      unsubNotifications();
      unsubSuggestions();
    };
  }, [currentUser, isApprovedUser]);

  // Auth logout handler
  const performLogout = async () => {
    try {
      if (currentUser) {
        await handleSignOut();
      }
    } catch (error) {
      console.error("Logout error:", error);
    }
    navigateTo(View.LANDING);
  };

  // Add Protocol submission handler
  const handleAddProtocol = async () => {
    if (!selectedAnimal || !newProcedure) return;
    
    const recordId = 'REC-' + Date.now();
    const dateFormatted = newDateTime 
      ? new Date(newDateTime).toLocaleString('en-US', { day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true })
      : new Date().toLocaleString('en-US', { day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true });
      
    const followUpFormatted = newFollowUp 
      ? new Date(newFollowUp).toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric' })
      : 'No follow-up';

    const newRecord: BiomedRecord = {
      id: recordId,
      dateTime: dateFormatted,
      procedure: newProcedure,
      followUpDate: followUpFormatted
    };

    if (currentUser) {
      try {
        const recordDoc = doc(db, 'animals', selectedAnimal.id, 'history', recordId);
        await setDoc(recordDoc, {
          id: recordId,
          dateTime: dateFormatted,
          procedure: newProcedure,
          followUpDate: followUpFormatted,
          createdBy: currentUser.uid,
          createdAt: new Date().toISOString()
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `animals/${selectedAnimal.id}/history/${recordId}`);
      }
    } else {
      // Offline fallback state update
      const updatedHistory = [...selectedAnimal.history, newRecord];
      const updatedAnimal = { ...selectedAnimal, history: updatedHistory };
      setSelectedAnimal(updatedAnimal);
      setAnimals(prev => prev.map(anim => anim.id === selectedAnimal.id ? updatedAnimal : anim));
    }

    setNewDateTime('');
    setNewProcedure('');
    setNewFollowUp('');
    setIsAddModalOpen(false);
  };

  // View Switcher Functions
  const navigateTo = (view: View, animal?: Animal) => {
    setCurrentView(view);
    if (animal) setSelectedAnimal(animal);
    setIsMobileMenuOpen(false);
    window.scrollTo(0, 0);
  };

  // --- Layout Components ---

  const Sidebar = () => (
    <aside className="hidden lg:flex w-72 flex-col bg-white border-r border-slate-100 p-6 sticky top-0 h-screen shrink-0">
      <div className="flex items-center gap-3 mb-10 px-2 transition-transform hover:scale-105 cursor-pointer group" onClick={() => navigateTo(View.LANDING)}>
        <div className="w-10 h-10 bg-brand-600 rounded-[14px] flex items-center justify-center shadow-lg shadow-brand-500/20 group-hover:rotate-12 transition-transform">
          <PawPrint className="w-6 h-6 text-white" />
        </div>
        <div>
          <span className="text-xl font-bold tracking-tight text-slate-900">VetStack</span>
          <p className="text-[13px] font-semibold text-brand-600 tracking-normal leading-none mt-1">Institutional</p>
        </div>
      </div>
      
      <nav className="flex-1 space-y-1.5">
        {[
          { id: View.ADMIN_DASHBOARD, icon: LayoutDashboard, label: 'Dashboard' },
          { id: View.ADMIN_DASHBOARD, icon: PawPrint, label: 'Patients hub' },
          { id: View.APPOINTMENTS, icon: Calendar, label: 'Appointments' },
          { id: View.REPORTS, icon: FileText, label: 'Protocol logs' },
          { id: View.OWNERS, icon: Users, label: 'Guardians' },
          ...(isSuperAdmin ? [
            { id: View.APPROVALS, icon: ShieldCheck, label: 'Account approvals' },
            { id: View.ADMIN_NOTIFICATIONS, icon: Bell, label: 'Admin notifications' },
            { id: View.FIELD_SUGGESTIONS, icon: Lightbulb, label: 'Field suggestions' }
          ] : isApprovedUser ? [
            { id: View.ADMIN_NOTIFICATIONS, icon: Bell, label: 'Bulletins' },
            { id: View.FIELD_SUGGESTIONS, icon: Lightbulb, label: 'Clinical suggestions' }
          ] : []),
        ].map((item) => (
            <button 
              key={item.label}
              onClick={() => navigateTo(item.id)} 
              className={`flex items-center gap-4 w-full p-3 rounded-xl transition-all group ${currentView === item.id ? 'bg-brand-50 text-brand-600 shadow-sm border border-brand-100' : 'text-slate-400 hover:bg-slate-50 hover:text-slate-600'}`}
            >
              <item.icon className="w-5 h-5 flex-shrink-0" /> 
              <span className="font-medium text-[14px] tracking-normal">{item.label}</span>
            </button>
        ))}

        <div className="pt-6 pb-4">
          <div className="h-px bg-slate-50"></div>
        </div>

        <button 
          onClick={() => navigateTo(View.SETTINGS)}
          className={`flex items-center gap-3 w-full p-3.5 rounded-xl transition-all ${currentView === View.SETTINGS ? 'bg-brand-50 text-brand-600 shadow-sm border border-brand-100' : 'text-slate-400 hover:bg-slate-50 hover:text-slate-600'}`}
        >
          <Settings className="w-5 h-5" /> 
          <span className="font-medium text-[14px] tracking-normal">Settings</span>
        </button>

        <div className="pt-8">
          <button 
            onClick={() => setIsAddModalOpen(true)}
            className="w-full h-12 bg-slate-900 hover:bg-slate-800 text-white rounded-xl flex items-center justify-center gap-3 shadow-xl transition-all active:scale-95 group mb-4"
          >
            <Plus className="w-5 h-5 group-hover:rotate-90 transition-transform" />
            <span className="text-[14px] font-semibold tracking-normal animate-none">New entry</span>
          </button>
        </div>
      </nav>

      <div className="mt-auto pt-6 border-t border-slate-50">
        <button 
          onClick={performLogout}
          className="flex items-center gap-3 w-full p-3.5 rounded-xl hover:bg-rose-50 text-rose-500 transition-all font-semibold text-[14px] tracking-normal"
        >
          <LogOut className="w-5 h-5" /> Logout
        </button>
      </div>
    </aside>
  );

  const BottomNav = () => {
    if (currentView === View.ADMIN_LOGIN) return null;
    
    return (
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 h-16 bg-white/95 backdrop-blur-md border-t border-slate-200 z-50 px-6 flex items-center justify-between pb-safe shadow-[0_-4px_20px_rgba(0,0,0,0.03)] focus-within:ring-0">
        <button onClick={() => navigateTo(View.LANDING)} className={`flex flex-col items-center gap-0.5 transition-colors ${currentView === View.LANDING ? 'text-brand-600' : 'text-slate-400 active:text-brand-400'}`}>
          <Home className="w-5 h-5" />
          <span className="text-[10px] font-medium tracking-normal normal-case">Home</span>
        </button>
        <button onClick={() => navigateTo(View.ADMIN_DASHBOARD)} className={`flex flex-col items-center gap-0.5 transition-colors ${currentView === View.ADMIN_DASHBOARD || currentView === View.APPOINTMENTS || currentView === View.OWNERS || currentView === View.SETTINGS ? 'text-brand-600' : 'text-slate-400 active:text-brand-400'}`}>
          <LayoutDashboard className="w-5 h-5" />
          <span className="text-[10px] font-medium tracking-normal normal-case">Admin</span>
        </button>
        <div className="relative -top-5">
          <button 
            onClick={() => setIsAddModalOpen(true)}
            className="w-12 h-12 bg-brand-600 rounded-full shadow-lg shadow-brand-500/40 flex items-center justify-center text-white ring-4 ring-white active:scale-90 transition-transform"
          >
            <Plus className="w-6 h-6" />
          </button>
        </div>
        <button 
          onClick={() => {
            if (selectedAnimal) {
              navigateTo(View.ANIMAL_RECORD, selectedAnimal);
            } else {
              navigateTo(View.ADMIN_DASHBOARD);
            }
          }} 
          className={`flex flex-col items-center gap-0.5 transition-colors ${currentView === View.ANIMAL_RECORD ? 'text-brand-600' : 'text-slate-400 active:text-brand-400'}`}
        >
          <FileText className="w-5 h-5" />
          <span className="text-[10px] font-medium tracking-normal normal-case">Record</span>
        </button>
        <button 
          onClick={() => navigateTo(View.REPORTS)}
          className={`flex flex-col items-center gap-0.5 transition-colors ${currentView === View.REPORTS ? 'text-brand-600' : 'text-slate-400 active:text-brand-400'}`}
        >
          <Bell className="w-5 h-5" />
          <span className="text-[10px] font-medium tracking-normal normal-case">Alerts</span>
        </button>
      </nav>
    );
  };

  const DashboardHeader = ({ title }: { title: string }) => (
        <header className="bg-white/80 backdrop-blur-md border-b border-slate-200 p-3 lg:p-4 sticky top-0 z-40 flex items-center justify-between">
      <div className="flex items-center gap-4">
        <button onClick={() => setIsMobileMenuOpen(true)} className="lg:hidden p-2 text-slate-500 bg-slate-100 rounded-lg">
          <Menu className="w-5 h-5" />
        </button>
        <h1 className="text-base lg:text-xl font-bold text-slate-900 tracking-tight whitespace-nowrap">{title}</h1>
      </div>
      
      <div className="flex items-center gap-4">
        <div className="hidden sm:flex items-center gap-2 bg-slate-100 px-3 py-1.5 rounded-full border border-slate-200/50">
          <Search className="w-4 h-4 text-slate-400" />
          <input type="text" placeholder="Search records..." className="bg-transparent border-none text-xs outline-none w-32 focus:w-48 transition-all" />
        </div>
        <div className="flex items-center gap-3 pl-4 border-l border-slate-200">
          <div className="text-right hidden sm:block">
            <p className="text-sm font-semibold text-slate-900 leading-none">{currentUser?.displayName || 'Dr. Alexander'}</p>
            <p className="text-[13px] font-medium text-brand-600 tracking-normal mt-1">{currentUser ? 'Medical Admin' : 'Guest access'}</p>
          </div>
          <div className="relative group cursor-pointer" onClick={() => navigateTo(View.SETTINGS)}>
            <img 
              src={currentUser?.photoURL || "https://images.unsplash.com/photo-1612349317150-e413f6a5b16d?w=100&h=100&fit=crop"} 
              alt="Admin" 
              className="w-10 h-10 rounded-xl object-cover ring-2 ring-brand-100 group-hover:ring-brand-500 transition-all shadow-sm" 
              referrerPolicy="no-referrer"
            />
            <div className="absolute bottom-0 right-0 w-3 h-3 bg-emerald-500 rounded-full border-2 border-white ring-1 ring-emerald-500/20"></div>
          </div>
        </div>
      </div>
    </header>
  );

  const MobileMenu = () => (
    <AnimatePresence>
      {isMobileMenuOpen && (
        <>
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsMobileMenuOpen(false)}
            className="fixed inset-0 bg-brand-950/60 backdrop-blur-sm z-[100] lg:hidden"
          />
          <motion.div 
            initial={{ x: '-100%' }}
            animate={{ x: 0 }}
            exit={{ x: '-100%' }}
            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
            className="fixed left-0 top-0 bottom-0 w-72 bg-brand-950 text-white p-6 z-[101] shadow-2xl lg:hidden flex flex-col"
          >
            <div className="flex items-center justify-between mb-10">
              <div className="flex items-center gap-3 px-2" onClick={() => navigateTo(View.LANDING)}>
                <div className="w-10 h-10 bg-brand-600 rounded-xl flex items-center justify-center">
                  <PawPrint className="w-6 h-6 text-white" />
                </div>
                <span className="text-2xl font-bold tracking-tight text-white">VetStack</span>
              </div>
              <button 
                onClick={() => setIsMobileMenuOpen(false)}
                className="w-10 h-10 rounded-xl bg-white/5 flex items-center justify-center hover:bg-white/10 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <nav className="flex-1 space-y-1.5">
              <button 
                onClick={() => { navigateTo(View.ADMIN_DASHBOARD); setIsMobileMenuOpen(false); }} 
                className={`flex items-center gap-3 w-full p-4 rounded-xl transition-all ${currentView === View.ADMIN_DASHBOARD ? 'bg-brand-600 text-white shadow-xl shadow-brand-500/10' : 'text-brand-200/60 hover:bg-white/5 hover:text-white'}`}
              >
                <LayoutDashboard className="w-5 h-5" /> 
                <span className="font-semibold text-sm">Dashboard</span>
              </button>
              <button 
                onClick={() => { navigateTo(View.ADMIN_DASHBOARD); setIsMobileMenuOpen(false); }}
                className={`flex items-center gap-3 w-full p-4 rounded-xl transition-all ${currentView === View.ADMIN_DASHBOARD ? 'bg-brand-600 text-white shadow-xl shadow-brand-500/10' : 'text-brand-200/60 hover:bg-white/5 hover:text-white'}`}
              >
                <PawPrint className="w-5 h-5" /> 
                <span className="font-semibold text-sm">Animals</span>
              </button>
              <button 
                onClick={() => { navigateTo(View.APPOINTMENTS); setIsMobileMenuOpen(false); }}
                className={`flex items-center gap-3 w-full p-4 rounded-xl transition-all ${currentView === View.APPOINTMENTS ? 'bg-brand-600 text-white shadow-xl shadow-brand-500/10' : 'text-brand-200/60 hover:bg-white/5 hover:text-white'}`}
              >
                <Calendar className="w-5 h-5" /> 
                <span className="font-semibold text-sm">Appointments</span>
              </button>
              <button 
                onClick={() => { navigateTo(View.REPORTS); setIsMobileMenuOpen(false); }}
                className={`flex items-center gap-3 w-full p-4 rounded-xl transition-all ${currentView === View.REPORTS ? 'bg-brand-600 text-white shadow-xl shadow-brand-500/10' : 'text-brand-200/60 hover:bg-white/5 hover:text-white'}`}
              >
                <FileText className="w-5 h-5" /> 
                <span className="font-semibold text-sm">Clinical reports</span>
              </button>
              <button 
                onClick={() => { navigateTo(View.OWNERS); setIsMobileMenuOpen(false); }}
                className={`flex items-center gap-3 w-full p-4 rounded-xl transition-all ${currentView === View.OWNERS ? 'bg-brand-600 text-white shadow-xl shadow-brand-500/10' : 'text-brand-200/60 hover:bg-white/5 hover:text-white'}`}
              >
                <Users className="w-5 h-5" /> 
                <span className="font-semibold text-sm">Owners</span>
              </button>
              {isSuperAdmin ? (
                <>
                  <button 
                    onClick={() => { navigateTo(View.APPROVALS); setIsMobileMenuOpen(false); }}
                    className={`flex items-center gap-3 w-full p-4 rounded-xl transition-all ${currentView === View.APPROVALS ? 'bg-brand-600 text-white shadow-xl shadow-brand-500/10' : 'text-brand-200/60 hover:bg-white/5 hover:text-white'}`}
                  >
                    <ShieldCheck className="w-5 h-5" /> 
                    <span className="font-semibold text-sm">Account approvals</span>
                  </button>
                  <button 
                    onClick={() => { navigateTo(View.ADMIN_NOTIFICATIONS); setIsMobileMenuOpen(false); }}
                    className={`flex items-center gap-3 w-full p-4 rounded-xl transition-all ${currentView === View.ADMIN_NOTIFICATIONS ? 'bg-brand-600 text-white shadow-xl shadow-brand-500/10' : 'text-brand-200/60 hover:bg-white/5 hover:text-white'}`}
                  >
                    <Bell className="w-5 h-5" /> 
                    <span className="font-semibold text-sm">Admin notifications</span>
                  </button>
                  <button 
                    onClick={() => { navigateTo(View.FIELD_SUGGESTIONS); setIsMobileMenuOpen(false); }}
                    className={`flex items-center gap-3 w-full p-4 rounded-xl transition-all ${currentView === View.FIELD_SUGGESTIONS ? 'bg-brand-600 text-white shadow-xl shadow-brand-500/10' : 'text-brand-200/60 hover:bg-white/5 hover:text-white'}`}
                  >
                    <Lightbulb className="w-5 h-5" /> 
                    <span className="font-semibold text-sm">Field suggestions</span>
                  </button>
                </>
              ) : isApprovedUser ? (
                <>
                  <button 
                    onClick={() => { navigateTo(View.ADMIN_NOTIFICATIONS); setIsMobileMenuOpen(false); }}
                    className={`flex items-center gap-3 w-full p-4 rounded-xl transition-all ${currentView === View.ADMIN_NOTIFICATIONS ? 'bg-brand-600 text-white shadow-xl shadow-brand-500/10' : 'text-brand-200/60 hover:bg-white/5 hover:text-white'}`}
                  >
                    <Bell className="w-5 h-5" /> 
                    <span className="font-semibold text-sm">Bulletins</span>
                  </button>
                  <button 
                    onClick={() => { navigateTo(View.FIELD_SUGGESTIONS); setIsMobileMenuOpen(false); }}
                    className={`flex items-center gap-3 w-full p-4 rounded-xl transition-all ${currentView === View.FIELD_SUGGESTIONS ? 'bg-brand-600 text-white shadow-xl shadow-brand-500/10' : 'text-brand-200/60 hover:bg-white/5 hover:text-white'}`}
                  >
                    <Lightbulb className="w-5 h-5" /> 
                    <span className="font-semibold text-sm">Clinical suggestions</span>
                  </button>
                </>
              ) : null}
              <div className="pt-4 pb-2 px-4">
                <div className="h-px bg-brand-900 pl-4"></div>
              </div>
              <button 
                onClick={() => { navigateTo(View.SETTINGS); setIsMobileMenuOpen(false); }}
                className={`flex items-center gap-3 w-full p-4 rounded-xl transition-all ${currentView === View.SETTINGS ? 'bg-brand-600 text-white shadow-xl shadow-brand-500/10' : 'text-brand-200/60 hover:bg-white/5 hover:text-white'}`}
              >
                <Settings className="w-5 h-5" /> 
                <span className="font-semibold text-sm">Settings</span>
              </button>
            </nav>

            <div className="mt-auto pt-6 border-t border-brand-900">
              <button 
                onClick={performLogout}
                className="flex items-center gap-3 w-full p-4 rounded-xl hover:bg-red-500/10 text-red-400 transition-all font-semibold text-sm"
              >
                <LogOut className="w-5 h-5" /> Logout session
              </button>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );

  // --- Views ---

  const LandingView = () => (
    <div className="min-h-screen bg-slate-50 lg:bg-slate-50/50 overflow-x-hidden">
      {/* Unified Nav (adapted from desktop but responsive) */}
      <nav className="fixed top-0 left-0 right-0 z-50 bg-white/70 backdrop-blur-xl border-b border-slate-200/50">
        <div className="max-w-7xl mx-auto px-4 lg:px-8 h-16 lg:h-20 flex items-center justify-between relative">
          
          {/* Mobile Menu Trigger (Left aligned on mobile, hidden on desktop) */}
          <div className="flex lg:hidden items-center justify-start z-10">
            <button onClick={() => setIsMobileMenuOpen(true)} className="p-2 -ml-2 text-slate-500 hover:text-slate-800 transition-colors" title="Toggle menu">
              <Menu className="w-5 h-5" />
            </button>
          </div>

          {/* Logo (Center aligned on mobile, left-aligned on desktop) */}
          <div 
            className="absolute left-1/2 -translate-x-1/2 lg:static lg:translate-x-0 flex items-center gap-2 cursor-pointer group z-10" 
            onClick={() => navigateTo(View.LANDING)}
          >
            <div className="w-8 h-8 lg:w-10 lg:h-10 bg-brand-600 rounded-xl flex items-center justify-center shadow-lg shadow-brand-500/20 group-hover:rotate-12 transition-transform">
              <PawPrint className="text-white w-4.5 h-4.5 lg:w-6 lg:h-6" />
            </div>
            <span className="text-base lg:text-2xl font-bold tracking-tight text-indigo-950">VetStack</span>
          </div>
          
          {/* Desktop Navigation Links */}
          <div className="hidden lg:flex items-center gap-8 text-[14px] font-medium text-slate-400">
            <button className="hover:text-brand-600 transition-colors">Features</button>
            <button className="hover:text-brand-600 transition-colors">Integration</button>
            <button className="hover:text-brand-600 transition-colors">Security</button>
          </div>

          {/* Desktop & Mobile Search Button (Right aligned) */}
          <div className="flex items-center justify-end z-10">
            {/* Desktop variant: Full button */}
            <button 
              onClick={() => setIsGlobalSearchOpen(true)}
              className="hidden lg:flex px-4 py-2 hover:bg-slate-100/80 text-slate-600 hover:text-slate-900 rounded-xl text-[14px] font-medium transition-all items-center gap-1.5 border border-slate-200/50 shadow-sm"
            >
              <Search className="w-3.5 h-3.5" />
              <span>Search index</span>
            </button>
            
            {/* Mobile variant: Simple neat search icon */}
            <button 
              onClick={() => setIsGlobalSearchOpen(true)}
              className="lg:hidden p-2 -mr-2 text-slate-500 hover:text-slate-800 transition-colors flex items-center justify-center rounded-xl bg-slate-50 w-9 h-9 border border-slate-200/30 shadow-sm"
              title="Search index"
            >
              <Search className="w-4 h-4" />
            </button>
          </div>
        </div>
      </nav>

      {/* Main Content (Responsive Hero + Bento) */}
      <main className="pt-20 lg:pt-32 pb-20 px-2 lg:px-8 max-w-7xl mx-auto">
        <div className="grid lg:grid-cols-2 gap-8 items-start">
          {/* Hero Content (left on desktop, top on mobile) */}
          <div className="space-y-8 lg:space-y-12">
            <div className="bg-gradient-to-br from-[#5B2EFF] via-[#6C3BFF] to-[#7B61FF] px-4 pt-10 pb-24 lg:pb-16 rounded-2xl relative shadow-2xl lg:min-h-[620px] flex flex-col lg:justify-start">
              <div className="space-y-4 text-center lg:text-left lg:px-8 lg:pt-16 mb-10 lg:mb-4">
                <motion.div
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="inline-flex items-center gap-2 bg-white/10 backdrop-blur-md px-3 py-1.5 rounded-full mb-2"
                >
                  <span className="w-1.5 h-1.5 bg-emerald-400 rounded-full animate-pulse"></span>
                  <span className="text-[13px] font-medium text-white/95 tracking-normal leading-none">Institutional system</span>
                </motion.div>
                <motion.h1 
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="text-[32px] lg:text-[48px] font-bold text-white tracking-[-0.02em] leading-[1.05]"
                >
                  Digital animal health records simplified
                </motion.h1>
                <motion.p 
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.1 }}
                  className="text-[15px] lg:text-[16px] text-white/70 max-w-[280px] lg:max-w-md mx-auto lg:mx-0 font-normal leading-relaxed"
                >
                  Professional infrastructure for clinicians to manage, share, and protect secure digital biomedical records.
                </motion.p>
              </div>

              {/* Animal Images (Responsive scaling) */}
              <div className="absolute lg:relative left-1/2 -translate-x-1/2 lg:left-0 lg:translate-x-0 bottom-0 translate-y-1/2 lg:translate-y-0 w-full lg:w-auto flex justify-center lg:justify-start items-end px-8 lg:px-8 pointer-events-none mt-4">
                <div className="relative flex items-end justify-center lg:justify-start">
                  <motion.img 
                    initial={{ opacity: 0, scale: 0.8, x: -20 }}
                    animate={{ opacity: 1, scale: 1, x: 0 }}
                    transition={{ delay: 0.3 }}
                    src="https://images.unsplash.com/photo-1583511655857-d19b40a7a54e?w=800&h=800&fit=crop" 
                    alt="Happy dog" 
                    className="w-32 h-32 lg:w-52 lg:h-52 object-cover rounded-xl lg:rounded-2xl border-4 lg:border-8 border-white shadow-2xl z-40 translate-x-4 lg:translate-x-0"
                    referrerPolicy="no-referrer"
                  />
                  <motion.img 
                    initial={{ opacity: 0, scale: 0.8, x: 20 }}
                    animate={{ opacity: 1, scale: 1, x: 0 }}
                    transition={{ delay: 0.4 }}
                    src="https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?w=400&h=400&fit=crop" 
                    alt="Happy cat" 
                    className="w-22 h-22 lg:w-38 lg:h-38 object-cover rounded-xl lg:rounded-2xl border-4 lg:border-8 border-white shadow-xl z-50 -translate-x-4 translate-y-2 lg:translate-x-[-30px] lg:translate-y-4"
                    referrerPolicy="no-referrer"
                  />
                </div>
              </div>
            </div>

            {/* Features (Visible on desktop below hero, or part of unified scroll) */}
            <div className="hidden lg:grid grid-cols-2 gap-4 lg:px-4">
              {[
                { icon: ShieldCheck, title: "E2E Encryption", desc: "Military grade data protection" },
                { icon: Share2, title: "Smart Sharing", desc: "Secure cryptographic links" },
              ].map((feature, i) => (
                <div key={i} className="bg-white border border-slate-100 p-5 rounded-xl flex items-center gap-4 hover:shadow-lg transition-all">
                  <div className="w-10 h-10 bg-brand-50 rounded-xl flex items-center justify-center text-brand-600">
                    <feature.icon className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-[14px] lg:text-[16px] font-semibold text-slate-900 tracking-normal">{feature.title}</h4>
                    <p className="text-[13px] font-normal text-slate-400 mt-0.5">{feature.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Right Column / Access Hub */}
          <div className="mt-20 lg:mt-0 space-y-6 lg:space-y-8 relative z-30">
            <motion.div 
               initial={{ opacity: 0, y: 30 }}
               animate={{ opacity: 1, y: 0 }}
               transition={{ delay: 0.5 }}
               className="bg-white rounded-2xl p-6 lg:p-10 space-y-6 lg:space-y-8 shadow-[0_25px_60px_rgba(0,0,0,0.08)] border border-slate-100"
            >
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 bg-brand-50 rounded-2xl flex items-center justify-center">
                  <FileText className="text-brand-600 w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-[16px] lg:text-[18px] font-semibold text-slate-900 tracking-normal">Access biological hub</h3>
                  <p className="text-[13px] lg:text-[14px] font-medium text-slate-400 mt-0.5">E2E security gateway active</p>
                </div>
              </div>

              <div className="space-y-3 lg:space-y-4">
                <div className="relative">
                  <div className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-300">
                    <PawPrint className="w-4 h-4" />
                  </div>
                  <input 
                    type="text" 
                    placeholder="Enter animal identifier" 
                    className="w-full h-14 bg-slate-50 border border-slate-100 rounded-2xl pl-12 text-[14px] lg:text-base focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:bg-white transition-all font-medium placeholder:text-slate-300" 
                  />
                </div>
                <div className="relative">
                  <div className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-300">
                    <Key className="w-4 h-4" />
                  </div>
                  <input 
                    type="password" 
                    placeholder="Passcode / verification OTP" 
                    className="w-full h-14 bg-slate-50 border border-slate-100 rounded-2xl pl-12 text-[14px] lg:text-base focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:bg-white transition-all font-medium placeholder:text-slate-300" 
                  />
                </div>
              </div>

              <button 
                onClick={() => navigateTo(View.ANIMAL_RECORD, animals[0] || MOCK_ANIMALS[0])}
                className="w-full h-14 bg-brand-600 hover:bg-brand-700 text-white font-semibold rounded-2xl flex items-center justify-center gap-3 shadow-xl shadow-brand-500/20 transition-all active:scale-95 text-[15px] lg:text-base tracking-normal"
              >
                Access records <ChevronRight className="w-4 h-4" />
              </button>

              <div className="flex items-center gap-3 p-4 bg-slate-50/50 rounded-2xl border border-slate-100/50">
                <div className="w-8 h-8 bg-white rounded-full flex items-center justify-center shadow-sm">
                  <ShieldCheck className="w-4 h-4 text-emerald-500" />
                </div>
                <p className="text-[13px] lg:text-[14px] text-slate-500 leading-relaxed font-normal">
                  Credentials managed by institutional admins. Support available via registered clinical channels.
                </p>
              </div>
            </motion.div>
            
            {/* Quick Links Group */}
            <div className="grid grid-cols-2 gap-3">
              <button className="bg-white p-4 rounded-2xl border border-slate-100 flex flex-col items-center gap-2 hover:border-brand-200 transition-colors group">
                <Stethoscope className="w-5 h-5 text-slate-300 group-hover:text-brand-600" />
                <span className="text-[13px] lg:text-[14px] font-medium text-slate-400">Services</span>
              </button>
              <button className="bg-white p-4 rounded-2xl border border-slate-100 flex flex-col items-center gap-2 hover:border-brand-200 transition-colors group">
                <Bell className="w-5 h-5 text-slate-300 group-hover:text-brand-600" />
                <span className="text-[13px] lg:text-[14px] font-medium text-slate-400">Updates</span>
              </button>
            </div>
          </div>
        </div>
      </main>

      {/* Share/Partnerships (Synchronized Section) */}
      <section className="bg-brand-950 py-16 lg:py-24 px-6 lg:px-12 relative overflow-hidden">
        <div className="absolute top-0 left-0 w-full h-full opacity-5 pointer-events-none">
          <div className="absolute top-0 right-0 w-[400px] h-[400px] bg-brand-500 rounded-full blur-[100px]"></div>
        </div>
        <div className="max-w-7xl mx-auto grid lg:grid-cols-2 gap-12 lg:gap-24 items-center relative z-10">
          <div className="space-y-6 lg:space-y-8 pt-8 lg:pt-0">
            <div className="flex items-center gap-3 lg:gap-4">
              <div className="w-10 h-10 lg:w-12 lg:h-12 bg-brand-600 rounded-xl lg:rounded-2xl flex items-center justify-center shadow-inner shrink-0 rotate-3">
                <Share2 className="text-white w-5 h-5 lg:w-6 lg:h-6" />
              </div>
              <div>
                <h2 className="text-[20px] lg:text-[22px] font-bold text-white leading-[1.3] text-left">Secure data interoperability</h2>
              </div>
            </div>
            <p className="text-[14px] lg:text-[18px] text-[#D1C7ED] font-normal leading-[1.5] max-w-md mb-6 lg:mb-8 text-left">
              Authorized personnel generate cryptographically signed clinical protocols for seamless sharing with external specialists.
            </p>
            <div className="flex flex-wrap gap-6 pt-2">
              <div className="flex items-center gap-3">
                <div className="w-5 h-5 bg-emerald-500/20 rounded-full flex items-center justify-center border border-emerald-500/30 font-semibold"><CheckCircle2 className="w-3 h-3 text-emerald-400" /></div>
                <span className="text-[13px] lg:text-[14px] font-medium leading-[1.2] text-white">E2E secure</span>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-5 h-5 bg-emerald-500/20 rounded-full flex items-center justify-center border border-emerald-500/30 font-semibold"><CheckCircle2 className="w-3 h-3 text-emerald-400" /></div>
                <span className="text-[13px] lg:text-[14px] font-medium leading-[1.2] text-white">Audit logged</span>
              </div>
            </div>
          </div>
          <div className="p-5 lg:p-10 bg-white/5 backdrop-blur-xl rounded-2xl border border-white/10 relative overflow-hidden group">
            <div className="space-y-5 relative z-10">
              <div className="bg-brand-500/20 text-brand-400 border border-brand-500/30 px-3 py-1 rounded-full text-[13px] lg:text-[14px] font-medium leading-[1.2] inline-block mb-3 mt-[-6px]">Verified testimonial</div>
              <p className="text-[14px] lg:text-xl font-normal text-slate-100 leading-[1.5] italic opacity-90">
                "Vetstack integration has completely synchronized our clinical workflow across three regional locations."
              </p>
              <div className="flex items-center gap-4 pt-3 lg:pt-6">
                <div className="relative">
                   <img src="https://images.unsplash.com/photo-1612349317150-e413f6a5b16d?w=200&h=200&fit=crop" className="w-10 h-10 lg:w-14 lg:h-14 rounded-xl object-cover border border-white/10 shadow-2xl" alt="Vet" />
                   <div className="absolute -bottom-1 -right-1 w-4 h-4 bg-emerald-500 rounded-full border-2 border-brand-900 flex items-center justify-center"><CheckCircle2 className="w-2 h-2 text-white" /></div>
                </div>
                <div>
                  <p className="text-sm lg:text-base text-white font-semibold leading-none">Dr. Robert Chen</p>
                  <p className="text-brand-400 text-[13px] lg:text-[14px] font-medium tracking-normal mt-1.5">Chief surgeon, institutional medical alpha</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Footer (Responsive Synchronized) */}
      <footer className="pt-[45px] lg:pt-20 pb-12 px-6 lg:px-12 bg-white border-t border-slate-100">
        <div className="max-w-7xl mx-auto flex flex-col lg:flex-row justify-between items-center gap-6 lg:gap-12">
          <div className="flex items-center gap-3 group cursor-pointer">
            <div className="w-10 h-10 bg-slate-900 rounded-xl flex items-center justify-center text-white shadow-xl">
               <PawPrint className="w-5 h-5" />
            </div>
            <span className="text-2xl font-bold tracking-tight text-slate-900">VetStack</span>
          </div>
          <div className="flex flex-wrap justify-center gap-4 lg:gap-12 text-[13px] lg:text-[14px] font-medium text-slate-400">
            <button className="hover:text-brand-600 transition-colors">Infrastructure</button>
            <button className="hover:text-brand-600 transition-colors">Privacy ethics</button>
            <button className="hover:text-brand-600 transition-colors">Global hub</button>
            <button onClick={() => navigateTo(View.ADMIN_LOGIN)} className="hover:text-brand-600 transition-colors font-semibold text-brand-600">Admin portal</button>
            <button className="hover:text-brand-600 transition-colors">Contact</button>
          </div>
          <p className="text-slate-400 text-[13px] font-medium leading-none">© 2026 Institutional records. Signed VTS-77</p>
        </div>
      </footer>
    </div>
  );
  const AdminLoginView = () => (
    <div className="min-h-screen bg-[#f8faff] flex flex-col items-center justify-center p-6 relative overflow-hidden">
      <div className="absolute top-0 left-0 w-full h-full pointer-events-none">
        <div className="absolute top-[-10%] right-[-10%] w-[40%] h-[40%] bg-brand-500/5 blur-[120px] rounded-full"></div>
        <div className="absolute bottom-[-10%] left-[-10%] w-[40%] h-[40%] bg-brand-500/5 blur-[120px] rounded-full"></div>
      </div>

      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="bg-white rounded-2xl p-6 lg:p-12 w-full max-w-md space-y-8 lg:space-y-12 border border-slate-100 shadow-[0_25px_60px_rgba(0,0,0,0.1)] relative z-10"
      >
        <div className="text-center space-y-5">
          <div className="inline-flex items-center justify-center w-16 h-16 lg:w-20 lg:h-20 bg-brand-600 rounded-xl lg:rounded-2xl shadow-2xl shadow-brand-500/40 mb-2 rotate-[-4deg]">
            <ShieldCheck className="text-white w-8 h-8 lg:w-10 lg:h-10" />
          </div>
          <div className="space-y-1">
            <h1 className="text-2xl lg:text-3xl font-bold text-slate-900 tracking-tight">Admin vault</h1>
            <p className="text-[13px] lg:text-[14px] text-slate-400 font-medium tracking-normal">Protected institutional resource gateway</p>
          </div>
        </div>

        {currentUser ? (
          <div className="space-y-6">
            <div className="bg-slate-50 border border-slate-100 p-4 rounded-xl flex items-center gap-3.5">
              <img 
                src={currentUser.photoURL || "https://images.unsplash.com/photo-1612349317150-e413f6a5b16d?w=100&h=100&fit=crop"} 
                className="w-12 h-12 rounded-xl object-cover ring-2 ring-brand-100" 
                referrerPolicy="no-referrer"
              />
              <div className="text-left min-w-0 flex-1">
                <p className="font-bold text-slate-800 text-sm lg:text-base leading-none truncate">{currentUser.displayName}</p>
                <p className="text-[12px] text-brand-600 font-medium tracking-normal truncate mt-1.5">{currentUser.email}</p>
              </div>
            </div>
            
            <button 
              onClick={() => navigateTo(View.ADMIN_DASHBOARD)}
              className="w-full h-14 lg:h-16 bg-brand-600 hover:bg-brand-700 text-white font-semibold rounded-2xl flex items-center justify-center gap-3 shadow-xl shadow-brand-500/30 transition-all active:scale-[0.97]"
            >
              Continue to dashboard
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            <p className="text-center text-xs lg:text-sm text-slate-400 font-medium leading-relaxed">
              Verify your institutional identity via Google SSO to access cryptographic health records and protocols.
            </p>
            
            <button 
              onClick={async () => {
                try {
                  const user = await signInWithGoogle();
                  if (user) {
                    navigateTo(View.ADMIN_DASHBOARD);
                  }
                } catch (err) {
                  console.error("SSO authentication error:", err);
                }
              }}
              className="w-full h-14 lg:h-16 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold rounded-2xl lg:rounded-3xl flex items-center justify-center gap-3 shadow-sm hover:shadow transition-all active:scale-[0.97] tracking-normal text-[14px] lg:text-[15px] cursor-pointer"
            >
              <svg className="w-5 h-5 flex-shrink-0" viewBox="0 0 24 24">
                <path fill="#EA4335" d="M12.24 10.285V14.4h6.887c-.275 1.565-1.88 4.604-6.887 4.604-4.33 0-7.859-3.578-7.859-8s3.53-8 7.859-8c2.46 0 4.105 1.025 5.047 1.926l3.227-3.107C18.29 2.138 15.485 1 12.24 1c-6.075 0-11 4.925-11 11s4.925 11 11 11c6.34 0 10.556-4.45 10.556-10.74 0-.72-.08-1.27-.176-1.815H12.24z"/>
              </svg>
              <span>Authenticate with Google</span>
            </button>

            <div className="relative py-2">
              <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-slate-100"></div></div>
              <div className="relative flex justify-center text-[11px]"><span className="bg-white px-3 font-semibold text-slate-300 tracking-wider uppercase">Sandbox Bypass</span></div>
            </div>

            <button 
              onClick={() => navigateTo(View.ADMIN_DASHBOARD)}
              className="w-full h-12 bg-slate-50 hover:bg-slate-100 text-slate-400 font-medium rounded-xl flex items-center justify-center gap-2 text-[13px] transition-all cursor-pointer"
            >
              <Key className="w-3.5 h-3.5" />
              <span>Offline admin guest mode</span>
            </button>
          </div>
        )}

        <div className="pt-2">
          <div className="flex items-center gap-3 justify-center text-[13px] lg:text-[14px] font-medium text-brand-600 tracking-normal opacity-60">
            <div className="h-px w-8 bg-brand-200"></div>
            E2E encrypted gateway
            <div className="h-px w-8 bg-brand-200"></div>
          </div>
        </div>
      </motion.div>
      
      <button 
        onClick={() => navigateTo(View.LANDING)}
        className="mt-8 text-slate-400 hover:text-brand-600 transition-colors font-semibold tracking-normal text-[14px] lg:text-[15px] flex items-center gap-2"
      >
        <ChevronLeft className="w-4 h-4" /> Exit secure session
      </button>
    </div>
  );

  const AdminDashboardView = () => (
    <div className="min-h-screen bg-slate-50 flex">
      <Sidebar />
      <main className="flex-1 flex flex-col min-w-0">
        <DashboardHeader title="Patients repository" />

        <div className="p-4 md:p-8 space-y-4 lg:space-y-8 flex-1 overflow-y-auto no-scrollbar pb-32 lg:pb-8">
          {/* Stats Bar */}
          <div className="flex flex-row overflow-x-auto lg:grid lg:grid-cols-4 gap-2.5 lg:gap-4 no-scrollbar pb-1 lg:pb-0 w-full">
            {[
              { label: 'total patients', value: '1,284', icon: PawPrint, color: 'text-brand-600', bg: 'bg-brand-50' },
              { label: 'today visits', value: '24', icon: Calendar, color: 'text-emerald-600', bg: 'bg-emerald-50' },
              { label: 'active reports', value: '89', icon: FileText, color: 'text-blue-600', bg: 'bg-blue-50' },
              { label: 'growth rate', value: '+12.4%', icon: Stethoscope, color: 'text-indigo-600', bg: 'bg-indigo-50' },
            ].map((stat, i) => (
              <motion.div 
                key={i}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.1 }}
                className="bg-white border border-slate-100 p-2.5 lg:p-4 rounded-xl lg:rounded-2xl flex items-center gap-2.5 lg:gap-3.5 group hover:border-brand-300 hover:shadow-md transition-all cursor-pointer relative overflow-hidden active:scale-95 flex-1 flex-shrink-0 min-w-[145px] lg:min-w-0"
              >
                <div className={`w-8 h-8 lg:w-11 lg:h-11 rounded-lg lg:rounded-xl ${stat.bg} ${stat.color} flex items-center justify-center shadow-sm group-hover:rotate-6 transition-transform flex-shrink-0`}>
                  <stat.icon className="w-4 h-4 lg:w-5.5 lg:h-5.5" />
                </div>
                <div className="min-w-0 text-left">
                  <p className="text-[15px] lg:text-[20px] font-bold text-slate-900 leading-none mb-0.5 lg:mb-1">{stat.value}</p>
                  <p className="text-[11px] lg:text-[13px] font-medium text-slate-400 leading-none truncate">{stat.label}</p>
                </div>
              </motion.div>
            ))}
          </div>

          {/* Filter Bar */}
          <div className="flex flex-col md:flex-row gap-3 lg:gap-4 items-end justify-between bg-white p-4 lg:p-5 rounded-2xl border border-slate-100 shadow-sm">
            <div className="flex-1 grid grid-cols-2 md:grid-cols-4 gap-3 lg:gap-4 w-full">
              <div className="space-y-1.5">
                <label className="typography-eyebrow-label text-slate-400 ml-1">Geographic filter</label>
                <select className="saas-input !py-2 lg:!py-2.5 !bg-white">
                  <option>All jurisdictions</option>
                  <option>Akure hub</option>
                  <option>Lagos central</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="typography-eyebrow-label text-slate-400 ml-1">Patient genus</label>
                <select className="saas-input !py-2 lg:!py-2.5 !bg-white">
                  <option>All types</option>
                  <option>Canine (Dog)</option>
                  <option>Feline (Cat)</option>
                  <option>Caprine (Goat)</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="typography-eyebrow-label text-slate-400 ml-1">Breed classification</label>
                <select className="saas-input !py-2 lg:!py-2.5 !bg-white">
                  <option>All breeds</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="typography-eyebrow-label text-slate-400 ml-1">Status protocol</label>
                <select className="saas-input !py-2 lg:!py-2.5 !bg-white">
                  <option>All records</option>
                  <option>Active</option>
                  <option>Archive</option>
                </select>
              </div>
            </div>
            <button className="btn-brand !py-2 lg:!py-2.5 !rounded-xl !px-5 lg:!px-6 text-[13px] lg:text-sm w-full md:w-auto flex items-center justify-center shadow-md">
              <Filter className="w-3.5 h-3.5 lg:w-4 lg:h-4 ml-[-4px]" /> Apply pipeline filters
            </button>
          </div>

          {/* Records Table */}
          <div className="bg-white rounded-2xl border border-slate-100 shadow-[0_15px_50px_rgba(0,0,0,0.03)] overflow-hidden">
            <div className="overflow-x-auto no-scrollbar">
              <table className="saas-table">
                <thead>
                  <tr>
                    <th className="!pl-8">Biometric identity</th>
                    <th>Patient name</th>
                    <th className="hidden md:table-cell">Subspecies / lineage</th>
                    <th className="hidden sm:table-cell">Guardian</th>
                    <th className="hidden lg:table-cell">Last consultation</th>
                    <th className="!pr-8 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {animals.map((animal, i) => (
                    <motion.tr 
                      key={animal.id} 
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.05 }}
                      className="group cursor-pointer hover:bg-slate-50/80 transition-colors"
                      onClick={() => navigateTo(View.ANIMAL_RECORD, animal)}
                    >
                      <td className="p-3 lg:p-4.5 !pl-8">
                        <div className="flex items-center gap-3 lg:gap-5">
                          <img 
                            src={animal.image} 
                            className="w-10 h-10 lg:w-12 lg:h-12 rounded-xl object-cover ring-4 ring-slate-50 group-hover:ring-brand-100 transition-all shadow-sm" 
                            referrerPolicy="no-referrer" 
                          />
                          <span className="font-mono text-[13px] font-semibold text-slate-400 bg-slate-50 px-2 py-1 rounded-md tracking-normal">{animal.id}</span>
                        </div>
                      </td>
                      <td className="p-3 lg:p-4.5">
                        <span className="typography-card-heading text-slate-900">{animal.name}</span>
                      </td>
                      <td className="p-3 lg:p-4.5 hidden md:table-cell">
                        <p className="typography-body-meta text-slate-800 font-medium">{animal.type}</p>
                        <p className="typography-eyebrow-label text-slate-400 mt-0.5">{animal.breed}</p>
                      </td>
                      <td className="p-3 lg:p-4.5 hidden sm:table-cell">
                        <div className="flex flex-col text-left">
                          <span className="typography-body-meta text-slate-900 font-medium leading-none">{animal.owner}</span>
                          <span className="typography-eyebrow-label text-brand-500 mt-1.5 bg-brand-50 px-2 py-0.5 rounded-full w-fit">Verified</span>
                        </div>
                      </td>
                      <td className="p-3 lg:p-4.5 hidden lg:table-cell">
                        <div className="flex items-center gap-2 text-slate-500">
                          <Clock className="w-3.5 h-3.5 text-slate-300" />
                          <span className="typography-body-meta text-slate-600 font-medium">{animal.lastVisit}</span>
                        </div>
                      </td>
                      <td className="p-3 lg:p-4.5 !pr-8 text-right">
                        <button className="w-9 h-9 lg:w-11 lg:h-11 inline-flex items-center justify-center bg-slate-50 text-slate-300 rounded-2xl group-hover:bg-brand-600 group-hover:text-white group-hover:shadow-xl group-hover:shadow-brand-500/20 transition-all">
                          <Eye className="w-4.5 h-4.5 lg:w-5 lg:h-5" />
                        </button>
                      </td>
                    </motion.tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="p-6 lg:p-8 bg-slate-50/50 border-t border-slate-100 flex items-center justify-between">
              <span className="typography-eyebrow-label text-slate-400">Registry range: 1-5 / 1,284 entries</span>
              <div className="flex gap-3">
                <button className="w-10 h-10 lg:w-12 lg:h-12 bg-white border border-slate-200 rounded-2xl flex items-center justify-center text-slate-400 hover:text-brand-600 hover:border-brand-200 transition-all"><ChevronLeft className="w-5 h-5" /></button>
                <button className="w-10 h-10 lg:w-12 lg:h-12 bg-brand-600 text-white rounded-2xl flex items-center justify-center font-semibold shadow-xl shadow-brand-500/20">1</button>
                <button className="w-10 h-10 lg:w-12 lg:h-12 bg-white border border-slate-200 rounded-2xl flex items-center justify-center text-slate-400 hover:text-brand-600 hover:border-brand-200 transition-all"><ChevronRight className="w-5 h-5" /></button>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );

  const AnimalRecordView = () => {
    if (!selectedAnimal) return <div>No diagnostic record available.</div>;

    return (
      <div className="min-h-screen bg-slate-50 flex">
        <Sidebar />
        <main className="flex-1 flex flex-col min-w-0 pb-20 lg:pb-0">
          <header className="bg-white/80 backdrop-blur-md border-b border-slate-200 p-3 lg:p-4 sticky top-0 z-40 flex items-center justify-between">
            <button 
              onClick={() => navigateTo(View.ADMIN_DASHBOARD)}
              className="flex items-center gap-2 text-brand-600 font-semibold tracking-normal text-[14px] hover:translate-x-[-2px] transition-transform"
            >
              <ChevronLeft className="w-4 h-4" /> Patient nexus
            </button>
            <div className="flex items-center gap-2">
              <button className="w-8 h-8 lg:w-10 lg:h-10 flex items-center justify-center hover:bg-slate-100 rounded-lg lg:rounded-xl transition-all text-slate-400"><Share2 className="w-4 h-4 lg:w-5 lg:h-5" /></button>
              <button className="w-8 h-8 lg:w-10 lg:h-10 flex items-center justify-center hover:bg-slate-100 rounded-lg lg:rounded-xl transition-all text-slate-400 border border-slate-200 sm:border-none"><MoreHorizontal className="w-4 h-4 lg:w-5 lg:h-5" /></button>
            </div>
          </header>

          <div className="p-4 lg:p-6 space-y-8 max-w-6xl mx-auto w-full no-scrollbar overflow-y-auto">
            {/* Clinical Identity Profile */}
            <section className="grid lg:grid-cols-[1fr,2fr] gap-6">
              <motion.div 
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="saas-card !border-brand-100/50 relative group"
              >
                <img 
                  src={selectedAnimal.image} 
                  className="w-full aspect-square object-cover saturate-[1.1] transition-transform duration-700 group-hover:scale-105" 
                  referrerPolicy="no-referrer"
                />
                <div className="absolute top-3 left-3">
                  <div className="status-badge status-active shadow-lg flex items-center gap-1.5 ring-4 ring-white/20">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Bio-active
                  </div>
                </div>
                <div className="p-5 lg:p-6 bg-brand-950 text-white relative overflow-hidden">
                  <div className="absolute top-0 right-0 w-32 h-32 bg-brand-600/10 blur-[40px] rounded-full translate-x-16 -translate-y-16"></div>
                  <div className="relative z-10">
                    <p className="text-[13px] font-medium text-brand-400 tracking-normal mb-1 opacity-80">Subject identity</p>
                    <h1 className="text-2xl lg:text-3xl font-bold leading-tight tracking-tight text-white">{selectedAnimal.name}</h1>
                    <div className="flex items-center gap-2 mt-4">
                      <div className="bg-brand-900/50 backdrop-blur-sm border border-brand-800/50 px-3 py-1.5 rounded-xl flex items-center gap-2 shadow-inner">
                        <ShieldCheck className="w-3.5 h-3.5 text-brand-400" />
                        <span className="font-mono text-[13px] lg:text-[14px] text-brand-200/70 font-semibold tracking-normal uppercase selection:bg-brand-500">ID: {selectedAnimal.id}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>

              <div className="space-y-6">
                  {/* Administrator Summary Stats */}
                  <div className="grid grid-cols-2 gap-3 lg:gap-4">
                    {[
                      { label: 'Biotype', val: selectedAnimal.type, icon: PawPrint, context: 'Genetic code', color: 'bg-indigo-50 text-indigo-600', dot: 'bg-indigo-500' },
                      { label: 'Lineage', val: selectedAnimal.breed, icon: FileText, context: 'Verified breed', color: 'bg-amber-50 text-amber-600', dot: 'bg-amber-500' },
                      { label: 'Age', val: `${selectedAnimal.age} Years`, icon: Clock, context: 'Lunar chron', color: 'bg-rose-50 text-rose-600', dot: 'bg-rose-500' },
                      { label: 'Guardian', val: selectedAnimal.owner.split(' ')[0], icon: Users, context: 'Authorized', color: 'bg-blue-50 text-blue-600', dot: 'bg-blue-500' },
                    ].map((info, i) => (
                      <motion.div 
                        key={info.label}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: i * 0.1 }}
                        className="bg-white border border-slate-100 p-4 lg:p-5 rounded-xl relative overflow-hidden group hover:border-brand-200 hover:shadow-xl hover:shadow-brand-500/5 transition-all duration-300 active:scale-[0.98]"
                      >
                        <div className="relative z-10 flex flex-col items-center text-center">
                          <div className={`w-8 h-8 lg:w-10 lg:h-10 rounded-xl ${info.color} flex items-center justify-center shadow-sm mb-3 group-hover:scale-110 transition-transform`}>
                            <info.icon className="w-4 h-4 lg:w-5 lg:h-5" />
                          </div>
                          <p className="typography-eyebrow-label text-slate-400 leading-none mb-1">{info.label}</p>
                          <div className="flex items-center gap-1.5 justify-center mb-1">
                            <div className={`w-1 h-1 rounded-full ${info.dot}`} />
                            <p className="typography-card-heading text-slate-900 leading-tight truncate">{info.val}</p>
                          </div>
                          <p className="typography-eyebrow-label text-slate-400/40 leading-none mt-1">{info.context}</p>
                        </div>
                      </motion.div>
                    ))}
                  <div className="col-span-2 bg-white border border-slate-100 p-4 lg:p-5 rounded-xl overflow-hidden relative group hover:border-brand-200 transition-all active:scale-[0.99] shadow-sm">
                    <div className="absolute top-[-20px] right-[-20px] w-24 h-24 bg-emerald-500/5 rounded-full blur-2xl"></div>
                    <div className="relative z-10 flex flex-col items-center text-center gap-4">
                      <div className="flex flex-col items-center gap-2">
                        <div className="w-10 h-10 lg:w-12 lg:h-12 rounded-2xl bg-emerald-50 flex items-center justify-center text-emerald-600 shadow-sm mb-1">
                          <MapPin className="w-5 h-5 lg:w-6 lg:h-6" />
                        </div>
                        <div>
                          <span className="typography-eyebrow-label text-slate-400 block mb-1">Stationary address</span>
                          <p className="typography-card-heading text-slate-900 leading-tight">{selectedAnimal.address}</p>
                        </div>
                      </div>
                      <button className="w-full h-10 px-6 bg-slate-50 hover:bg-emerald-50 text-slate-400 hover:text-emerald-600 rounded-xl transition-colors flex items-center justify-center gap-2 border border-slate-100 hover:border-emerald-100">
                        <MapPin className="w-3.5 h-3.5" /> <span className="typography-eyebrow-label text-slate-500">Pin on map</span>
                      </button>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col gap-3">
                  <button className="w-full btn-brand !rounded-xl !py-3.5 lg:!py-4 shadow-xl text-sm lg:text-base flex items-center justify-center gap-2">
                    <Share2 className="w-4 h-4 lg:w-5 lg:h-5" /> Generate secure link
                  </button>
                  <button className="w-full btn-ghost border border-slate-200 !rounded-xl hover:bg-white !py-3 lg:!py-4 text-[14px] lg:text-sm font-semibold tracking-normal text-slate-500 flex items-center justify-center gap-2">
                    <Clock className="w-4 h-4 lg:w-5 lg:h-5" /> Access timeline
                  </button>
                </div>
              </div>
            </section>

            {/* Biomedical Timeline */}
            <section className="space-y-8 flex flex-col items-center">
              <div className="flex flex-col items-center text-center gap-6 border-b border-slate-100 pb-8 w-full max-w-2xl">
                <div className="space-y-1">
                  <h2 className="typography-section-title text-slate-900">Clinical logs</h2>
                  <p className="typography-eyebrow-label text-slate-400">Patient intervention history</p>
                </div>
                <button 
                  onClick={() => setIsAddModalOpen(true)}
                  className="w-full sm:w-auto h-12 px-10 bg-brand-600 hover:bg-brand-700 text-white rounded-full text-[14px] font-semibold tracking-normal transition-all shadow-xl shadow-brand-500/20 flex items-center justify-center active:scale-95"
                >
                  <Plus className="w-4 h-4 mr-2" /> Add new protocol
                </button>
              </div>

              <div className="space-y-5 w-full max-w-2xl relative">
                {selectedAnimal.history.length > 0 ? (
                  selectedAnimal.history.map((record, i) => (
                    <motion.div 
                      key={record.id} 
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.1 }}
                      className="group"
                    >
                      <div className="bg-white border border-slate-100 p-5 lg:p-6 rounded-xl group-hover:border-brand-200 group-hover:shadow-2xl group-hover:shadow-brand-500/5 transition-all duration-500 relative overflow-hidden">
                        <div className="absolute top-0 right-0 w-32 h-32 bg-slate-50 rounded-full blur-3xl opacity-0 group-hover:opacity-100 transition-opacity"></div>
                        <div className="space-y-5 relative z-10">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                              <span className="typography-eyebrow-label text-brand-600 bg-brand-50 px-3 py-1.5 rounded-lg border border-brand-100/50 leading-none">Protocol</span>
                              <div className="flex items-center gap-1.5 text-slate-400">
                                <Clock className="w-3.5 h-3.5" />
                                <span className="typography-body-meta text-slate-500 font-medium">{record.dateTime.split(',')[0]}</span>
                              </div>
                            </div>
                            <button className="w-9 h-9 flex items-center justify-center text-slate-300 hover:text-brand-600 hover:bg-brand-50 rounded-xl transition-all">
                              <MoreHorizontal className="w-5 h-5" />
                            </button>
                          </div>
                          
                          <div className="text-center py-2">
                            <h4 className="typography-card-heading text-slate-900 group-hover:text-brand-600 transition-colors">{record.procedure}</h4>
                          </div>
                          
                          <div className="pt-5 border-t border-slate-50 flex flex-wrap items-center justify-center gap-6">
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 rounded-xl bg-slate-100 flex items-center justify-center text-slate-400 border border-white shadow-sm">
                                <Stethoscope className="w-4 h-4" />
                              </div>
                              <span className="typography-eyebrow-label text-slate-400 font-medium">Team Alpha</span>
                            </div>
                            <div className="flex items-center gap-3 bg-emerald-50/80 px-4 py-2 rounded-xl border border-emerald-100/50 shadow-sm">
                              <Calendar className="w-4 h-4 text-emerald-600" />
                              <span className="typography-eyebrow-label text-emerald-800">Next: {record.followUpDate}</span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  ))
                ) : (
                  <div className="bg-white border-2 border-dashed border-slate-200 p-16 lg:p-24 rounded-2xl text-center space-y-6">
                    <div className="w-20 h-20 bg-slate-50 rounded-xl flex items-center justify-center mx-auto text-slate-200 rotate-3">
                      <FileText className="w-10 h-10" />
                    </div>
                    <div className="space-y-2">
                       <p className="text-slate-900 font-bold text-xl lg:text-2xl tracking-tight leading-none">Registry empty</p>
                      <p className="text-slate-400 text-[13px] lg:text-sm font-medium tracking-normal opacity-60">No protocols indexed for this subject</p>
                    </div>
                    <button 
                      onClick={() => setIsAddModalOpen(true)}
                      className="inline-flex items-center gap-2 text-brand-600 font-semibold tracking-normal text-[14px] hover:text-brand-700 transition-colors"
                    >
                      <Plus className="w-4 h-4" /> Initialize first record
                    </button>
                  </div>
                )}
              </div>
            </section>
          </div>
        </main>
      </div>
    );
  };

  const AppointmentsView = () => (
    <div className="flex bg-slate-50 min-h-screen">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0">
        <DashboardHeader title="Appointments" />
        <main className="p-4 lg:p-8 pb-24">
          <div className="bg-white p-8 lg:p-12 rounded-2xl border border-slate-200 flex flex-col items-center justify-center text-center shadow-sm">
            <div className="w-14 h-14 lg:w-20 lg:h-20 bg-brand-50 rounded-xl lg:rounded-2xl flex items-center justify-center text-brand-600 mb-4 lg:mb-6 shadow-inner">
              <Calendar className="w-7 h-7 lg:w-10 lg:h-10" />
            </div>
            <h2 className="text-xl lg:text-2xl font-bold text-slate-900">Upcoming appointments</h2>
            <p className="text-sm lg:text-base text-slate-500 mt-2 max-w-md font-medium">The appointment scheduling system is being initialized. Check back soon for the live calendar integration.</p>
          </div>
        </main>
      </div>
    </div>
  );

  const ReportsView = () => (
    <div className="flex bg-slate-50 min-h-screen">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0">
        <DashboardHeader title="Clinical reports" />
        <main className="p-4 lg:p-8 pb-24">
          <div className="bg-white p-8 lg:p-12 rounded-2xl border border-slate-200 flex flex-col items-center justify-center text-center shadow-sm">
            <div className="w-14 h-14 lg:w-20 lg:h-20 bg-brand-50 rounded-xl lg:rounded-2xl flex items-center justify-center text-brand-600 mb-4 lg:mb-6 shadow-inner">
              <FileText className="w-7 h-7 lg:w-10 lg:h-10" />
            </div>
            <h2 className="text-xl lg:text-2xl font-bold text-slate-900">System diagnostics & reports</h2>
            <p className="text-sm lg:text-base text-slate-500 mt-2 max-w-md font-medium">Detailed clinical analytics and PDF exports will be available in the next system update.</p>
          </div>
        </main>
      </div>
    </div>
  );

  const OwnersView = () => (
    <div className="flex bg-slate-50 min-h-screen">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0">
        <DashboardHeader title="Owners repository" />
        <main className="p-4 lg:p-8 pb-24">
          <div className="bg-white p-8 lg:p-12 rounded-2xl border border-slate-200 flex flex-col items-center justify-center text-center shadow-sm">
            <div className="w-14 h-14 lg:w-20 lg:h-20 bg-brand-50 rounded-xl lg:rounded-2xl flex items-center justify-center text-brand-600 mb-4 lg:mb-6 shadow-inner">
              <Users className="w-7 h-7 lg:w-10 lg:h-10" />
            </div>
            <h2 className="text-xl lg:text-2xl font-bold text-slate-900">Certified guardians</h2>
            <p className="text-sm lg:text-base text-slate-500 mt-2 max-w-md font-medium">Owner profile management and biometric verification logs are currently in staging.</p>
          </div>
        </main>
      </div>
    </div>
  );

  const SettingsView = () => (
    <div className="flex bg-slate-50 min-h-screen">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0">
        <DashboardHeader title="Settings" />
        <main className="p-4 lg:p-8 pb-24">
          <div className="bg-white p-8 lg:p-12 rounded-2xl border border-slate-200 flex flex-col items-center justify-center text-center shadow-sm">
            <div className="w-14 h-14 lg:w-20 lg:h-20 bg-brand-50 rounded-xl lg:rounded-2xl flex items-center justify-center text-brand-600 mb-4 lg:mb-6 shadow-inner">
              <Settings className="w-7 h-7 lg:w-10 lg:h-10" />
            </div>
            <h2 className="text-xl lg:text-2xl font-bold text-slate-900">Preferences</h2>
            <p className="text-sm lg:text-base text-slate-500 mt-2 max-w-md font-medium">Configure clinical protocols, user permissions, and institutional branding here.</p>
          </div>
        </main>
      </div>
    </div>
  );

  const AddBiomedModal = () => (
    <AnimatePresence>
      {isAddModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 bg-brand-950/40 backdrop-blur-md"
            onClick={() => setIsAddModalOpen(false)}
          />
          <motion.div 
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            className="relative bg-white w-full max-w-lg rounded-2xl overflow-hidden shadow-2xl ring-1 ring-black/5"
          >
            <div className="px-6 py-6 border-b border-slate-50 flex items-center justify-between bg-white/80 backdrop-blur-md sticky top-0 z-10">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-brand-600 rounded-xl flex items-center justify-center text-white shadow-lg shadow-brand-500/20">
                  <Plus className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-[16px] lg:text-[18px] font-semibold text-slate-900 tracking-normal">New protocol</h2>
                  <p className="text-[13px] lg:text-[14px] font-semibold text-brand-600 tracking-normal mt-0.5">Clinical record append</p>
                </div>
              </div>
              <button 
                onClick={() => setIsAddModalOpen(false)}
                className="w-10 h-10 flex items-center justify-center hover:bg-slate-50 rounded-xl transition-all text-slate-400"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-6 max-h-[75vh] overflow-y-auto no-scrollbar">
              <div className="space-y-2">
                <label className="text-[13px] lg:text-[14px] font-semibold text-slate-400 tracking-normal flex items-center gap-2">
                  <Calendar className="w-3.5 h-3.5 text-brand-500" /> Timestamp
                </label>
                <input 
                  type="datetime-local" 
                  value={newDateTime}
                  onChange={(e) => setNewDateTime(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-100 rounded-xl py-3.5 px-4 font-mono text-[13px] lg:text-[14px] tracking-normal focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 outline-none transition-all text-slate-700" 
                />
              </div>

              <div className="space-y-4">
                <label className="text-[13px] lg:text-[14px] font-semibold text-slate-400 tracking-normal flex items-center gap-2">
                  <Stethoscope className="w-3.5 h-3.5 text-brand-500" /> Clinical diagnosis
                </label>
                <textarea 
                  value={newProcedure}
                  onChange={(e) => setNewProcedure(e.target.value)}
                  placeholder="Describe medical intervention protocols..." 
                  className="w-full bg-slate-50 border border-slate-100 rounded-2xl py-4 px-4 min-h-[140px] resize-none text-[14px] font-medium text-slate-700 placeholder:text-slate-300 focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 outline-none transition-all leading-relaxed"
                ></textarea>
              </div>

              <div className="space-y-2">
                <label className="text-[13px] lg:text-[14px] font-semibold text-slate-400 tracking-normal flex items-center gap-2">
                  <Clock className="w-3.5 h-3.5 text-brand-500" /> Follow-up date
                </label>
                <div className="relative">
                  <Calendar className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-300" />
                  <input 
                    type="date" 
                    value={newFollowUp}
                    onChange={(e) => setNewFollowUp(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-100 rounded-xl py-3.5 pl-12 pr-4 text-[14px] lg:text-[15px] font-semibold text-slate-700 focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 outline-none transition-all" 
                  />
                </div>
              </div>
            </div>

            <div className="p-6 bg-slate-50/50 flex items-center gap-3 border-t border-slate-100">
              <button 
                onClick={handleAddProtocol}
                className="flex-[2] h-12 bg-brand-600 hover:bg-brand-700 text-white rounded-[14px] text-sm font-semibold tracking-normal shadow-lg shadow-brand-500/20 transition-all active:scale-[0.98]"
              >
                Confirm entry
              </button>
              <button 
                onClick={() => setIsAddModalOpen(false)}
                className="flex-1 h-12 bg-white hover:bg-slate-50 text-slate-500 rounded-[14px] text-[14px] lg:text-sm font-semibold tracking-normal border border-slate-200 transition-all"
              >
                Cancel
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );

  const GlobalSearchOverlay = () => (
    <AnimatePresence>
      {isGlobalSearchOpen && (
        <div className="fixed inset-0 z-[100] flex items-start justify-center pt-[12vh] px-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => {
              setIsGlobalSearchOpen(false);
              setGlobalSearchQuery('');
            }}
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-md"
          />
          <motion.div
            initial={{ opacity: 0, y: -20, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.98 }}
            className="bg-white/95 backdrop-blur-md w-full max-w-xl rounded-2xl border border-slate-100 shadow-[0_20px_50px_rgba(0,0,0,0.12)] overflow-hidden relative z-[101]"
          >
            <div className="p-4 border-b border-slate-100 flex items-center gap-3">
              <Search className="w-5 h-5 text-slate-400 shrink-0" />
              <input
                type="text"
                autoFocus
                placeholder="Query animal name, ID, breed, or type..."
                value={globalSearchQuery}
                onChange={(e) => setGlobalSearchQuery(e.target.value)}
                className="w-full bg-transparent border-none outline-none text-slate-800 font-bold placeholder:text-slate-400 py-1 text-sm lg:text-base"
              />
              <button
                onClick={() => {
                  setIsGlobalSearchOpen(false);
                  setGlobalSearchQuery('');
                }}
                className="p-1 px-3 bg-slate-100 hover:bg-slate-200 text-slate-500 rounded-lg text-[13px] lg:text-[14px] font-semibold tracking-normal transition-all"
              >
                Esc
              </button>
            </div>

            <div className="max-h-[300px] overflow-y-auto p-2 divide-y divide-slate-50 no-scrollbar">
              {animals.filter(animal => 
                animal.name.toLowerCase().includes(globalSearchQuery.toLowerCase()) ||
                animal.id.toLowerCase().includes(globalSearchQuery.toLowerCase()) ||
                animal.type.toLowerCase().includes(globalSearchQuery.toLowerCase()) ||
                animal.breed.toLowerCase().includes(globalSearchQuery.toLowerCase())
              ).length > 0 ? (
                animals.filter(animal => 
                  animal.name.toLowerCase().includes(globalSearchQuery.toLowerCase()) ||
                  animal.id.toLowerCase().includes(globalSearchQuery.toLowerCase()) ||
                  animal.type.toLowerCase().includes(globalSearchQuery.toLowerCase()) ||
                  animal.breed.toLowerCase().includes(globalSearchQuery.toLowerCase())
                ).map((animal) => (
                  <div
                    key={animal.id}
                    onClick={() => {
                      navigateTo(View.ANIMAL_RECORD, animal);
                      setIsGlobalSearchOpen(false);
                      setGlobalSearchQuery('');
                    }}
                    className="p-3 hover:bg-brand-50/50 rounded-xl cursor-pointer flex items-center justify-between group transition-all"
                  >
                    <div className="flex items-center gap-3">
                      <img src={animal.image} className="w-9 h-9 rounded-lg object-cover" referrerPolicy="no-referrer" />
                      <div className="text-left">
                        <p className="font-bold text-slate-800 group-hover:text-brand-700 transition-colors text-xs lg:text-sm">{animal.name}</p>
                        <p className="text-[13px] lg:text-[14px] text-slate-400 font-medium tracking-normal mt-0.5">{animal.type} · {animal.breed}</p>
                      </div>
                    </div>
                    <span className="font-mono text-[13px] text-slate-400 bg-slate-100 px-2 py-0.5 rounded-md tracking-normal">{animal.id}</span>
                  </div>
                ))
              ) : (
                <div className="p-8 text-center text-slate-400 text-[14px] font-medium tracking-normal opacity-60">
                  No matching patients found.
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );

  const ApprovalsView = () => {
    const [actionLoading, setActionLoading] = useState<string | null>(null);

    const toggleApproval = async (uid: string, currentApproved: boolean) => {
      setActionLoading(uid);
      try {
        const userDocRef = doc(db, 'users', uid);
        await setDoc(userDocRef, { 
          approved: !currentApproved, 
          updatedAt: new Date().toISOString() 
        }, { merge: true });
      } catch (err) {
        console.error("Error toggling approval:", err);
      } finally {
        setActionLoading(null);
      }
    };

    return (
      <div className="min-h-screen bg-slate-50 flex">
        <Sidebar />
        <main className="flex-1 flex flex-col min-w-0">
          <DashboardHeader title="Security Clearance" />

          <div className="p-4 md:p-8 space-y-6 flex-1 overflow-y-auto no-scrollbar pb-32 lg:pb-8">
            <div className="space-y-1 text-left">
              <h2 className="text-xl font-bold text-slate-900 tracking-tight">Security Approvals Queue</h2>
              <p className="text-[13px] md:text-sm font-medium text-slate-400">
                You are logged in as the permanent Super Administrator (<span className="text-slate-600 font-semibold">{currentUser?.email}</span>). Approve or revoke platform credentials of institutional staff inside VetStack.
              </p>
            </div>

            {/* Approvals Table */}
            <div className="bg-white rounded-2xl border border-slate-100 shadow-[0_15px_50px_rgba(0,0,0,0.03)] overflow-hidden">
              <div className="p-5 border-b border-slate-50 flex items-center justify-between">
                <div>
                  <h3 className="typography-card-heading text-slate-800 text-[15px]">SSO Users Registry</h3>
                  <p className="text-[11px] font-medium text-slate-400 mt-0.5">Total registered logins: {allUsers.length}</p>
                </div>
                <span className="text-[11px] font-semibold text-brand-600 uppercase tracking-wider bg-brand-50 px-2.5 py-1 rounded-full">
                  Realtime connection live
                </span>
              </div>

              <div className="overflow-x-auto no-scrollbar">
                <table className="saas-table">
                  <thead>
                    <tr>
                      <th className="!pl-8">User Name / Email</th>
                      <th className="hidden md:table-cell">Registered Date</th>
                      <th>Account Status</th>
                      <th className="!pr-8 text-right">Verification Trigger</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50 text-left">
                    {allUsers.length > 0 ? (
                      allUsers.map((user, i) => (
                        <motion.tr 
                          key={user.uid} 
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: i * 0.04 }}
                          className="hover:bg-slate-50/80 transition-colors"
                        >
                          <td className="p-4.5 !pl-8">
                            <div className="flex items-center gap-3.5">
                              {user.photoURL ? (
                                <img src={user.photoURL} className="w-10 h-10 rounded-full object-cover ring-2 ring-slate-100" referrerPolicy="no-referrer" />
                              ) : (
                                <div className="w-10 h-10 rounded-full bg-brand-100 text-brand-600 flex items-center justify-center font-bold text-sm">
                                  {user.email?.charAt(0).toUpperCase()}
                                </div>
                              )}
                              <div className="min-w-0">
                                <span className="typography-card-heading text-slate-900 block truncate">{user.displayName || 'Authorized Clinician'}</span>
                                <span className="text-[12px] font-semibold text-slate-400 block truncate font-mono mt-0.5">{user.email}</span>
                              </div>
                            </div>
                          </td>
                          <td className="p-4.5 hidden md:table-cell border-none">
                            <div className="flex items-center gap-2 text-slate-500">
                              <Calendar className="w-3.5 h-3.5 text-slate-300" />
                              <span className="typography-body-meta text-slate-600 font-medium">
                                {user.createdAt ? new Date(user.createdAt).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Unknown'}
                              </span>
                            </div>
                          </td>
                          <td className="p-4.5 border-none">
                            {user.email === 'doctorhulklimited@gmail.com' || user.email === 'projectpalng@gmail.com' ? (
                              <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-violet-50 text-violet-600 rounded-full text-xs font-semibold leading-none border border-violet-100 shadow-sm shadow-violet-500/5">
                                <span className="w-1.5 h-1.5 rounded-full bg-violet-500 animate-pulse"></span>
                                Super Admin
                              </span>
                            ) : user.approved ? (
                              <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-50 text-emerald-600 rounded-full text-xs font-semibold leading-none border border-emerald-100 shadow-sm shadow-emerald-500/5">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                                Approved
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-amber-50 text-amber-600 rounded-full text-xs font-semibold leading-none border border-amber-100 animate-pulse shadow-sm shadow-amber-500/5">
                                <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
                                Awaiting Approval
                              </span>
                            )}
                          </td>
                          <td className="p-4.5 !pr-8 text-right border-none">
                            {user.email === 'doctorhulklimited@gmail.com' || user.email === 'projectpalng@gmail.com' ? (
                              <span className="text-[11px] font-semibold text-violet-500/60 uppercase tracking-wider pr-4">Permanent Owner</span>
                            ) : (
                              <button 
                                onClick={() => toggleApproval(user.uid, !!user.approved)}
                                disabled={actionLoading === user.uid}
                                className={`h-10 px-4 rounded-xl text-xs font-bold tracking-normal transition-all duration-150 active:scale-95 flex items-center justify-center ml-auto gap-2 border shadow-sm ${
                                  user.approved 
                                    ? 'bg-white hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 text-slate-500 border-slate-200 cursor-pointer' 
                                    : 'bg-brand-600 hover:bg-brand-700 text-white border-brand-500 hover:shadow-brand-500/10 cursor-pointer'
                                }`}
                              >
                                {actionLoading === user.uid ? (
                                  <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin"></div>
                                ) : user.approved ? (
                                  'Revoke Access'
                                ) : (
                                  'Approve Access'
                                )}
                              </button>
                            )}
                          </td>
                        </motion.tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={4} className="p-12 text-center text-slate-400 border-none">
                          <ShieldCheck className="w-12 h-12 text-slate-200 mx-auto mb-3 animate-pulse" />
                          <p className="text-sm font-semibold tracking-normal text-slate-500">No registered credentials found</p>
                          <p className="text-xs text-slate-400 mt-1">Lobbies will appear here as staff initialize via Google SSO.</p>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </main>
      </div>
    );
  };

  const AdminNotificationsView = () => {
    const [title, setTitle] = useState('');
    const [message, setMessage] = useState('');
    const [type, setType] = useState<'info' | 'warning' | 'success' | 'alert'>('info');
    const [submitting, setSubmitting] = useState(false);

    const handleCreate = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!title.trim() || !message.trim()) return;
      setSubmitting(true);
      const id = 'NOTIF-' + Date.now();
      try {
        await setDoc(doc(db, 'notifications', id), {
          id,
          title: title.trim(),
          message: message.trim(),
          type,
          createdBy: currentUser?.email || 'System',
          createdAt: new Date().toISOString()
        });
        setTitle('');
        setMessage('');
      } catch (err) {
        console.error("Error creating notification:", err);
      } finally {
        setSubmitting(false);
      }
    };

    const handleDelete = async (id: string) => {
      try {
        await deleteDoc(doc(db, 'notifications', id));
      } catch (err) {
        console.error("Error deleting notification:", err);
      }
    };

    return (
      <div className="min-h-screen bg-slate-50 flex">
        <Sidebar />
        <main className="flex-1 flex flex-col min-w-0">
          <DashboardHeader title={isSuperAdmin ? "Admin Notifications" : "Bulletins"} />

          <div className="p-4 md:p-8 space-y-6 flex-1 overflow-y-auto no-scrollbar pb-32 lg:pb-8">
            <div className="space-y-1 text-left">
              <h2 className="text-xl font-bold text-slate-900 tracking-tight">
                {isSuperAdmin ? "System Alerts & Broadcast Log" : "Clinical Bulletins"}
              </h2>
              <p className="text-[13px] md:text-sm font-medium text-slate-400">
                {isSuperAdmin 
                  ? "Broadcast important safety alerts, system bulletins, or operational announcements directly to clinical staff."
                  : "View real-time operational broadcasts, safety alerts, and system notices published by clinic administrators."
                }
              </p>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
              {/* Write Notification Panel (Super Admin only) */}
              {isSuperAdmin && (
                <div className="xl:col-span-5 bg-white rounded-2xl border border-slate-100 shadow-[0_15px_50px_rgba(0,0,0,0.03)] p-6 text-left">
                  <h3 className="text-base font-bold text-slate-800 mb-4 flex items-center gap-2">
                    <Bell className="w-5 h-5 text-brand-600" />
                    Post New Announcement
                  </h3>
                  <form onSubmit={handleCreate} className="space-y-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1.5">Announcement Title</label>
                      <input 
                        type="text" 
                        value={title} 
                        onChange={(e) => setTitle(e.target.value)}
                        placeholder="e.g., Surgery Wing Maintenance" 
                        className="w-full h-11 px-4 bg-slate-50/50 border border-slate-100 rounded-xl text-sm focus:outline-none focus:border-brand-500 font-medium" 
                        required
                      />
                    </div>
                    
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1.5">Alert Level</label>
                        <select 
                          value={type} 
                          onChange={(e: any) => setType(e.target.value)}
                          className="w-full h-11 px-3 bg-slate-50/50 border border-slate-100 rounded-xl text-sm focus:outline-none focus:border-brand-500 font-medium"
                        >
                          <option value="info">Info (Blue)</option>
                          <option value="success">Success (Green)</option>
                          <option value="warning">Warning (Amber)</option>
                          <option value="alert">Critical (Red)</option>
                        </select>
                      </div>
                      <div className="flex flex-col justify-end">
                        <span className="text-[11px] font-semibold text-slate-400 ml-1 mb-2">Scope: Live Channel</span>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1.5">Message Content</label>
                      <textarea
                        value={message}
                        onChange={(e) => setMessage(e.target.value)}
                        rows={4}
                        placeholder="Write message detailing the clinic changes..."
                        className="w-full p-4 bg-slate-50/50 border border-slate-100 rounded-xl text-sm focus:outline-none focus:border-brand-500 font-medium resize-none"
                        required
                      />
                    </div>

                    <button 
                      type="submit" 
                      disabled={submitting}
                      className="w-full h-11 bg-brand-600 hover:bg-brand-700 text-white rounded-xl font-bold text-xs tracking-normal shadow-md shadow-brand-500/10 active:scale-95 transition-all flex items-center justify-center gap-2"
                    >
                      {submitting ? (
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                      ) : (
                        <>
                          <CornerDownRight className="w-4 h-4" />
                          <span>Publish Broadcast</span>
                        </>
                      )}
                    </button>
                  </form>
                </div>
              )}

              {/* Feed Display */}
              <div className={`${isSuperAdmin ? 'xl:col-span-7' : 'xl:col-span-12'} space-y-4`}>
                <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-[0_15px_50px_rgba(0,0,0,0.03)] flex items-center justify-between text-left">
                  <div>
                    <h3 className="text-[14px] font-bold text-slate-800">Operational Log ({notifications.length})</h3>
                    <p className="text-[11px] font-medium text-slate-400 mt-0.5">Updated in real-time</p>
                  </div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-brand-600 bg-brand-50 px-2 rounded-md">Live Stream</span>
                </div>

                {notifications.length > 0 ? (
                  notifications.map((notif, i) => {
                    let typeStyles = {
                      border: 'border-l-[6px] border-l-slate-400',
                      badge: 'bg-slate-50 text-slate-600 border border-slate-100',
                      title: 'text-slate-900',
                      iconBg: 'bg-slate-100 text-slate-500'
                    };
                    if (notif.type === 'alert') {
                      typeStyles = {
                        border: 'border-l-[6px] border-l-rose-500',
                        badge: 'bg-rose-50 text-rose-600 border border-rose-100',
                        title: 'text-slate-900',
                        iconBg: 'bg-rose-50 text-rose-500'
                      };
                    } else if (notif.type === 'warning') {
                      typeStyles = {
                        border: 'border-l-[6px] border-l-amber-500',
                        badge: 'bg-amber-50 text-amber-600 border border-amber-100',
                        title: 'text-slate-900',
                        iconBg: 'bg-amber-50 text-amber-500'
                      };
                    } else if (notif.type === 'success') {
                      typeStyles = {
                        border: 'border-l-[6px] border-l-emerald-500',
                        badge: 'bg-emerald-50 text-emerald-600 border border-emerald-100',
                        title: 'text-slate-900',
                        iconBg: 'bg-emerald-50 text-emerald-500'
                      };
                    } else if (notif.type === 'info') {
                      typeStyles = {
                        border: 'border-l-[6px] border-l-sky-500',
                        badge: 'bg-sky-50 text-sky-600 border border-sky-100',
                        title: 'text-slate-900',
                        iconBg: 'bg-sky-50 text-sky-500'
                      };
                    }

                    return (
                      <motion.div 
                        key={notif.id}
                        initial={{ opacity: 0, y: 15 }}
                        animate={{ opacity: 1, y: 0 }}
                        className={`bg-white rounded-2xl p-5 ${typeStyles.border} border border-slate-100 shadow-[0_4px_25px_rgba(0,0,0,0.015)] text-left flex gap-4`}
                      >
                        <div className={`w-10 h-10 rounded-xl ${typeStyles.iconBg} flex items-center justify-center shrink-0`}>
                          <Bell className="w-5 h-5" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex flex-wrap items-center justify-between gap-2.5">
                            <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${typeStyles.badge}`}>
                              {notif.type || 'info'}
                            </span>
                            <span className="text-[11px] font-semibold text-slate-400 font-mono">
                              {notif.createdAt ? new Date(notif.createdAt).toLocaleDateString() : 'Active'}
                            </span>
                          </div>
                          <h4 className="text-base font-bold text-slate-800 mt-1.5 leading-tight">{notif.title}</h4>
                          <p className="text-sm font-medium text-slate-500 mt-1.5 leading-relaxed whitespace-pre-wrap">{notif.message}</p>
                          <div className="mt-3 flex items-center justify-between border-t border-slate-50 pt-2.5">
                            <span className="text-xs font-bold text-slate-400">By: {notif.createdBy || 'Administrator'}</span>
                            {isSuperAdmin && (
                              <button 
                                onClick={() => handleDelete(notif.id)}
                                className="text-xs text-rose-500 hover:text-rose-600 hover:underline font-bold transition-all"
                              >
                                Delete Broadcast
                              </button>
                            )}
                          </div>
                        </div>
                      </motion.div>
                    );
                  })
                ) : (
                  <div className="bg-white rounded-2xl border border-slate-100 p-12 text-center text-slate-400 shadow-[0_15px_50px_rgba(0,0,0,0.03)] font-medium">
                    <Bell className="w-12 h-12 text-slate-200 mx-auto mb-3 animate-pulse" />
                    <p className="text-slate-500 text-sm font-semibold">No announcements logged yet</p>
                    <p className="text-xs text-slate-400 mt-1">
                      {isSuperAdmin ? "Write and publish announcements in the left console." : "System broadcasts will appear here once published."}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </main>
      </div>
    );
  };

  const FieldSuggestionsView = () => {
    const [fieldName, setFieldName] = useState('');
    const [category, setCategory] = useState('Diagnostics');
    const [description, setDescription] = useState('');
    const [submitting, setSubmitting] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!fieldName.trim() || !description.trim()) return;
      setSubmitting(true);
      const id = 'SUG-' + Date.now();
      try {
        await setDoc(doc(db, 'fieldSuggestions', id), {
          id,
          fieldName: fieldName.trim(),
          category,
          description: description.trim(),
          suggestedBy: currentUser?.displayName || 'Authorized Clinician',
          suggestedByEmail: currentUser?.email || '',
          status: 'pending',
          createdAt: new Date().toISOString()
        });
        setFieldName('');
        setDescription('');
      } catch (err) {
        console.error("Error submitting field suggestion:", err);
      } finally {
        setSubmitting(false);
      }
    };

    const handleStatusUpdate = async (id: string, status: 'approved' | 'rejected') => {
      try {
        await updateDoc(doc(db, 'fieldSuggestions', id), { status });
      } catch (err) {
        console.error("Error updating field suggestion status:", err);
      }
    };

    const handleDelete = async (id: string) => {
      try {
        await deleteDoc(doc(db, 'fieldSuggestions', id));
      } catch (err) {
        console.error("Error deleting field suggestion:", err);
      }
    };

    return (
      <div className="min-h-screen bg-slate-50 flex">
        <Sidebar />
        <main className="flex-1 flex flex-col min-w-0">
          <DashboardHeader title="Field Suggestions" />

          <div className="p-4 md:p-8 space-y-6 flex-1 overflow-y-auto no-scrollbar pb-32 lg:pb-8">
            <div className="space-y-1 text-left">
              <h2 className="text-xl font-bold text-slate-900 tracking-tight">Clinical Field Suggestions</h2>
              <p className="text-[13px] md:text-sm font-medium text-slate-400">
                Submit, review, and organize custom biomedical fields, diagnostic metrics, or protocol template upgrades. Only Super Administrators can approve suggestions.
              </p>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
              {/* Suggest Form */}
              <div className="xl:col-span-5 bg-white rounded-2xl border border-slate-100 shadow-[0_15px_50px_rgba(0,0,0,0.03)] p-6 text-left">
                <h3 className="text-base font-bold text-slate-800 mb-4 flex items-center gap-2">
                  <Lightbulb className="w-5 h-5 text-amber-500" />
                  Suggest Custom Clinical Field
                </h3>
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1.5">Proposed Field Name</label>
                    <input 
                      type="text" 
                      value={fieldName} 
                      onChange={(e) => setFieldName(e.target.value)}
                      placeholder="e.g., Oxygen Saturation (SpO2)" 
                      className="w-full h-11 px-4 bg-slate-50/50 border border-slate-100 rounded-xl text-sm focus:outline-none focus:border-brand-500 font-medium" 
                      required
                    />
                  </div>
                  
                  <div>
                    <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1.5">Department Category</label>
                    <select 
                      value={category} 
                      onChange={(e) => setCategory(e.target.value)}
                      className="w-full h-11 px-3 bg-slate-50/50 border border-slate-100 rounded-xl text-sm focus:outline-none focus:border-brand-500 font-medium"
                    >
                      <option value="Diagnostics">Diagnostics</option>
                      <option value="Cardiology">Cardiology</option>
                      <option value="Surgical Care">Surgical Care</option>
                      <option value="Emergency Response">Emergency Response</option>
                      <option value="General Checkup">General Checkup</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1.5">Justification & Layout Notes</label>
                    <textarea
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      rows={4}
                      placeholder="Explain how this custom field will streamline veterinary biometric tracking..."
                      className="w-full p-4 bg-slate-50/50 border border-slate-100 rounded-xl text-sm focus:outline-none focus:border-brand-500 font-medium resize-none"
                      required
                    />
                  </div>

                  <button 
                    type="submit" 
                    disabled={submitting}
                    className="w-full h-11 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-bold text-xs tracking-normal shadow-md active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {submitting ? (
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    ) : (
                      <>
                        <CornerDownRight className="w-4 h-4" />
                        <span>Submit Proposal</span>
                      </>
                    )}
                  </button>
                </form>
              </div>

              {/* Proposals List */}
              <div className="xl:col-span-7 space-y-4 text-left">
                <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-[0_15px_50px_rgba(0,0,0,0.03)] flex items-center justify-between">
                  <div>
                    <h3 className="text-[14px] font-bold text-slate-800">Review Proposals Log ({fieldSuggestions.length})</h3>
                    <p className="text-[11px] font-medium text-slate-400 mt-0.5">Clinic suggestions queue</p>
                  </div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-brand-600 bg-brand-50 px-2 rounded-md">Advisory Desk</span>
                </div>

                {fieldSuggestions.length > 0 ? (
                  fieldSuggestions.map((sug, i) => (
                    <motion.div 
                      key={sug.id}
                      initial={{ opacity: 0, y: 15 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="bg-white rounded-2xl p-5 border border-slate-100 shadow-[0_4px_25px_rgba(0,0,0,0.015)] relative flex flex-col gap-3"
                    >
                      <div className="flex items-center justify-between flex-wrap gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-brand-600 bg-brand-50 px-2.5 py-1 rounded-lg">
                            {sug.category}
                          </span>
                          <span className="text-[11px] font-semibold text-slate-400 font-mono">
                            {sug.createdAt ? new Date(sug.createdAt).toLocaleDateString() : 'Recent'}
                          </span>
                        </div>
                        
                        {sug.status === 'approved' ? (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-50 text-emerald-600 rounded-full text-xs font-bold leading-none border border-emerald-100">
                            Approved
                          </span>
                        ) : sug.status === 'rejected' ? (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-rose-50 text-rose-600 rounded-full text-xs font-bold leading-none border border-rose-100">
                            Rejected
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-amber-50 text-amber-600 rounded-full text-xs font-bold leading-none border border-amber-100">
                            Pending Admin
                          </span>
                        )}
                      </div>

                      <div>
                        <h4 className="text-base font-bold text-slate-800 flex items-center gap-1.5">
                          <ClipboardList className="w-4.5 h-4.5 text-slate-400" />
                          {sug.fieldName}
                        </h4>
                        <p className="text-sm font-medium text-slate-500 mt-2 leading-relaxed">{sug.description}</p>
                      </div>

                      <div className="pt-2 border-t border-slate-50 flex items-center justify-between flex-wrap gap-2 text-xs font-bold">
                        <span className="text-slate-400 font-medium">
                          Suggested by: <span className="text-slate-600 font-bold">{sug.suggestedBy}</span> ({sug.suggestedByEmail})
                        </span>

                        <div className="flex items-center gap-2">
                          {isSuperAdmin && sug.status === 'pending' && (
                            <>
                              <button 
                                onClick={() => handleStatusUpdate(sug.id, 'approved')}
                                className="h-8 px-3 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 font-bold transition-all shadow-sm active:scale-95 cursor-pointer"
                              >
                                Approve Field
                              </button>
                              <button 
                                onClick={() => handleStatusUpdate(sug.id, 'rejected')}
                                className="h-8 px-3 rounded-lg bg-white border border-slate-200 text-rose-500 hover:bg-rose-50 font-bold transition-all active:scale-95 cursor-pointer"
                              >
                                Reject
                              </button>
                            </>
                          )}
                          {isSuperAdmin && (
                            <button 
                              onClick={() => handleDelete(sug.id)}
                              className="text-slate-400 hover:text-rose-500 px-1 hover:underline font-bold transition-all leading-none py-1.5"
                            >
                              Dismiss
                            </button>
                          )}
                        </div>
                      </div>
                    </motion.div>
                  ))
                ) : (
                  <div className="bg-white rounded-2xl border border-slate-100 p-12 text-center text-slate-400 shadow-[0_15px_50px_rgba(0,0,0,0.03)] font-medium">
                    <Lightbulb className="w-12 h-12 text-slate-200 mx-auto mb-3 animate-pulse" />
                    <p className="text-slate-500 text-sm font-semibold">No suggestions submitted yet</p>
                    <p className="text-xs text-slate-400 mt-1">Submit proposal details using the left panel suggestion form.</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </main>
      </div>
    );
  };

  if (isAuthLoading) {
    return (
      <div className="min-h-screen bg-slate-900 flex flex-col items-center justify-center p-6 text-white text-center">
        <motion.div 
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="space-y-6 flex flex-col items-center"
        >
          <div className="w-16 h-16 bg-brand-600 rounded-2xl flex items-center justify-center shadow-xl shadow-brand-500/20 animate-bounce mb-2">
            <PawPrint className="w-8 h-8 text-white" />
          </div>
          <p className="text-sm font-semibold text-slate-400 tracking-wider uppercase">Loading secure database...</p>
          <div className="animate-spin rounded-full h-8 w-8 border-2 border-brand-500 border-t-transparent"></div>
        </motion.div>
      </div>
    );
  }

  if (!currentUser) {
    return (
      <div className="min-h-screen bg-[#f8faff] flex flex-col items-center justify-center p-6 relative overflow-hidden">
        <div className="absolute top-0 left-0 w-full h-full pointer-events-none">
          <div className="absolute top-[-10%] right-[-10%] w-[40%] h-[40%] bg-brand-500/5 blur-[120px] rounded-full"></div>
          <div className="absolute bottom-[-10%] left-[-10%] w-[40%] h-[40%] bg-brand-500/5 blur-[120px] rounded-full"></div>
        </div>

        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="bg-white rounded-3xl p-8 lg:p-12 w-full max-w-md space-y-8 border border-slate-100 shadow-[0_25px_60px_rgba(0,0,0,0.06)] relative z-10 text-center"
        >
          <div className="space-y-5">
            <div className="inline-flex items-center justify-center w-16 h-16 bg-brand-600 rounded-2xl shadow-2xl shadow-brand-500/35 mb-2 rotate-[-4deg]">
              <ShieldCheck className="text-white w-8 h-8" />
            </div>
            <div className="space-y-2">
              <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">VetStack Gateway</h1>
              <p className="text-[14px] text-slate-500 font-medium leading-relaxed max-w-xs mx-auto">
                To access institutional clinical reports, biometric details, and animal health records, please authenticate.
              </p>
            </div>
          </div>

          <div className="space-y-4">
            <p className="text-xs text-slate-400 font-semibold uppercase tracking-wider">
              Single Sign-On Verification
            </p>
            
            <button 
              onClick={async () => {
                try {
                  const user = await signInWithGoogle();
                  if (user) {
                    navigateTo(View.ADMIN_DASHBOARD);
                  }
                } catch (err) {
                  console.error("SSO authentication error:", err);
                }
              }}
              className="w-full h-14 bg-brand-600 hover:bg-brand-700 text-white font-semibold rounded-2xl flex items-center justify-center gap-3.5 shadow-xl shadow-brand-500/25 hover:shadow-brand-500/35 transition-all active:scale-[0.97] cursor-pointer text-[15px]"
            >
              <svg className="w-5 h-5 flex-shrink-0" viewBox="0 0 24 24">
                <path fill="#FFFFFF" d="M12.24 10.285V14.4h6.887c-.275 1.565-1.88 4.604-6.887 4.604-4.33 0-7.859-3.578-7.859-8s3.53-8 7.859-8c2.46 0 4.105 1.025 5.047 1.926l3.227-3.107C18.29 2.138 15.485 1 12.24 1c-6.075 0-11 4.925-11 11s4.925 11 11 11c6.34 0 10.556-4.45 10.556-10.74 0-.72-.08-1.27-.176-1.815H12.24z"/>
              </svg>
              <span>Authenticate with Google</span>
            </button>
          </div>

          <div className="pt-4 border-t border-slate-50">
            <div className="flex items-center gap-3 justify-center text-[12px] font-semibold text-brand-600/80 tracking-wider uppercase">
              <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-ping"></span>
              Secure Connection Active
            </div>
          </div>
        </motion.div>
      </div>
    );
  }

  if (currentUser && !isApprovedUser) {
    return (
      <div className="min-h-screen bg-[#f8faff] flex flex-col items-center justify-center p-6 relative overflow-hidden text-center select-none">
        <div className="absolute top-0 left-0 w-full h-full pointer-events-none">
          <div className="absolute top-[-10%] right-[-10%] w-[40%] h-[40%] bg-amber-500/5 blur-[120px] rounded-full"></div>
          <div className="absolute bottom-[-10%] left-[-10%] w-[40%] h-[40%] bg-amber-500/5 blur-[120px] rounded-full"></div>
        </div>

        <motion.div 
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="bg-white rounded-3xl p-8 lg:p-12 w-full max-w-md space-y-8 border border-slate-100 shadow-[0_25px_60px_rgba(0,0,0,0.06)] relative z-10 text-center"
        >
          <div className="space-y-5">
            <div className="inline-flex items-center justify-center w-16 h-16 bg-amber-500 rounded-2xl shadow-xl shadow-amber-500/25 mb-2 relative">
              <Clock className="text-white w-8 h-8 animate-pulse" />
              <span className="absolute -top-1 -right-1 flex h-3 w-3">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-3 w-3 bg-amber-500"></span>
              </span>
            </div>
            
            <div className="space-y-2">
              <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Account Awaiting Approval</h1>
              <p className="text-[14px] text-slate-500 font-medium leading-relaxed max-w-xs mx-auto">
                Welcome! Your VetStack account is currently awaiting clearance by the super administrator.
              </p>
            </div>
          </div>

          <div className="bg-slate-50 rounded-2xl p-4 text-left border border-slate-100 space-y-2.5">
            <div className="flex items-center gap-3">
              {currentUser.photoURL ? (
                <img src={currentUser.photoURL} className="w-8 h-8 rounded-full border border-slate-200" referrerPolicy="no-referrer" />
              ) : (
                <div className="w-8 h-8 rounded-full bg-brand-100 text-brand-600 flex items-center justify-center font-bold text-xs">
                  {currentUser.email?.charAt(0).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-700 truncate leading-tight">{currentUser.displayName || 'Authorized Member'}</p>
                <p className="text-[11px] font-semibold text-slate-400 truncate tracking-tight font-mono">{currentUser.email}</p>
              </div>
            </div>
            <div className="h-px bg-slate-200/50"></div>
            <p className="text-[11px] text-slate-400 leading-relaxed font-semibold">
              Once an institutional clinician approves your request, this dashboard will activate automatically in real-time.
            </p>
          </div>

          <div className="space-y-3">
            <div className="text-[12px] font-semibold text-amber-600 flex items-center justify-center gap-2">
              <span className="w-1.5 h-1.5 bg-amber-500 rounded-full animate-ping"></span>
              Institutional vetting in progress (doctorhulklimited@gmail.com)
            </div>

            <button 
              onClick={performLogout}
              className="w-full h-12 border border-slate-200 hover:bg-slate-50 text-slate-500 font-semibold rounded-xl flex items-center justify-center gap-2 transition-all text-sm active:scale-[0.98] cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign out of session</span>
            </button>
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="antialiased selection:bg-brand-100 selection:text-brand-700">
      <MobileMenu />
      <AnimatePresence mode="wait">
        {currentView === View.LANDING && (
          <motion.div key="landing" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <LandingView />
          </motion.div>
        )}
        {currentView === View.ADMIN_LOGIN && (
          <motion.div key="login" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <AdminLoginView />
          </motion.div>
        )}
        {currentView === View.ADMIN_DASHBOARD && (
          <motion.div key="dashboard" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <AdminDashboardView />
          </motion.div>
        )}
        {currentView === View.ANIMAL_RECORD && (
          <motion.div key="record" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <AnimalRecordView />
          </motion.div>
        )}
        {currentView === View.APPOINTMENTS && (
          <motion.div key="appointments" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <AppointmentsView />
          </motion.div>
        )}
        {currentView === View.REPORTS && (
          <motion.div key="reports" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <ReportsView />
          </motion.div>
        )}
        {currentView === View.OWNERS && (
          <motion.div key="owners" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <OwnersView />
          </motion.div>
        )}
        {currentView === View.SETTINGS && (
          <motion.div key="settings" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <SettingsView />
          </motion.div>
        )}
        {currentView === View.APPROVALS && (
          <motion.div key="approvals" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <ApprovalsView />
          </motion.div>
        )}
        {currentView === View.ADMIN_NOTIFICATIONS && (
          <motion.div key="admin_notifications" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <AdminNotificationsView />
          </motion.div>
        )}
        {currentView === View.FIELD_SUGGESTIONS && (
          <motion.div key="field_suggestions" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <FieldSuggestionsView />
          </motion.div>
        )}
      </AnimatePresence>

      <AddBiomedModal />
      <GlobalSearchOverlay />
      <BottomNav />
    </div>
  );
}

