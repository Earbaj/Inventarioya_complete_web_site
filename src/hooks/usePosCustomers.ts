import { useState, useEffect, useRef } from "react";
import { Customer } from "@/types";
import { CustomerService } from "@/lib/api/client";

/**
 * পিওএস কাস্টমার সার্চ, ড্রপডাউন ও নতুন কাস্টমার তৈরির কাস্টম হুক (POS Customers Hook)
 * কাস্টমার লোড, ডিব্যউন্স সার্চ, পেজিনেশন এবং ফর্ম সাবমিশন পরিচালনা করে।
 */
export function usePosCustomers() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [customerMeta, setCustomerMeta] = useState<{
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    hasNextPage: boolean;
  }>({
    total: 0,
    page: 1,
    limit: 20,
    totalPages: 1,
    hasNextPage: false,
  });

  const [customerSearch, setCustomerSearch] = useState("");
  const [isCustomerDropdownOpen, setIsCustomerDropdownOpen] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [isLoadingCustomers, setIsLoadingCustomers] = useState(false);
  const [isLoadingMoreCustomers, setIsLoadingMoreCustomers] = useState(false);

  const [showAddCustomerModal, setShowAddCustomerModal] = useState(false);
  const [newCustomerForm, setNewCustomerForm] = useState({
    name: "",
    phone: "",
    address: "",
    openingBalance: 0,
  });
  const [isCreatingCustomer, setIsCreatingCustomer] = useState(false);
  const [customerFormError, setCustomerFormError] = useState<string | null>(null);

  const [customerName, setCustomerName] = useState("Walk-in Customer");
  const [customerPhone, setCustomerPhone] = useState("");
  const abortControllerRef = useRef<AbortController | null>(null);
  const requestSeqRef = useRef(0);
  const isCreatingCustomerRef = useRef(false);

  // কাস্টমার ফেচিং ও পেজিনেশন
  const fetchCustomers = async (search = "", page = 1, append = false) => {
    let controller: AbortController;
    let reqSeq: number;

    if (!append) {
      abortControllerRef.current?.abort();
      controller = new AbortController();
      abortControllerRef.current = controller;
      reqSeq = ++requestSeqRef.current;
      setIsLoadingCustomers(true);
    } else {
      controller = abortControllerRef.current || new AbortController();
      if (!abortControllerRef.current) {
        abortControllerRef.current = controller;
      }
      reqSeq = requestSeqRef.current;
      setIsLoadingMoreCustomers(true);
    }

    try {
      const res = await CustomerService.getCustomers({
        search,
        page,
        limit: 20,
        signal: controller.signal,
      });
      if (reqSeq !== requestSeqRef.current || controller.signal.aborted) return;
      if (append) {
        setCustomers((prev) => {
          const seen = new Set(prev.map((c) => c.id));
          const uniqueNew = res.data.filter((c) => !seen.has(c.id));
          return [...prev, ...uniqueNew];
        });
      } else {
        setCustomers(res.data);
      }
      setCustomerMeta(res.meta);
    } catch (err: any) {
      if (err?.code === "ERR_CANCELED" || err?.name === "CanceledError") return;
      console.error("Failed to load customers", err);
    } finally {
      if (reqSeq === requestSeqRef.current) {
        setIsLoadingCustomers(false);
        setIsLoadingMoreCustomers(false);
      }
    }
  };

  // ডিব্যউন্সড সার্চ
  useEffect(() => {
    const timer = setTimeout(() => {
      fetchCustomers(customerSearch, 1, false);
    }, 280);
    return () => clearTimeout(timer);
  }, [customerSearch]);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const loadMoreCustomers = () => {
    if (!customerMeta.hasNextPage || isLoadingMoreCustomers) return;
    fetchCustomers(customerSearch, customerMeta.page + 1, true);
  };

  const handleSelectCustomer = (cust: Customer | null) => {
    if (cust) {
      setSelectedCustomer(cust);
      setCustomerName(cust.name);
      setCustomerPhone(cust.phone || "");
    } else {
      setSelectedCustomer(null);
      setCustomerName("Walk-in Customer");
      setCustomerPhone("");
    }
    setIsCustomerDropdownOpen(false);
  };

  const handleCreateCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isCreatingCustomerRef.current || isCreatingCustomer) return;
    const cleanName = newCustomerForm.name.trim();
    const cleanPhone = newCustomerForm.phone.trim();
    if (!cleanName || !cleanPhone) {
      setCustomerFormError("Customer name and phone number are required.");
      return;
    }
    isCreatingCustomerRef.current = true;
    setIsCreatingCustomer(true);
    setCustomerFormError(null);

    try {
      const created = await CustomerService.createCustomer({
        name: cleanName,
        phone: cleanPhone,
        address: newCustomerForm.address.trim(),
        openingBalance: Math.max(0, Number(newCustomerForm.openingBalance || 0)),
      });

      setCustomers((prev) => [created, ...prev.filter((c) => c.id !== created.id)]);
      handleSelectCustomer(created);
      setShowAddCustomerModal(false);
      setNewCustomerForm({ name: "", phone: "", address: "", openingBalance: 0 });
    } catch (err: any) {
      console.error("Failed to create customer", err);
      setCustomerFormError(
        err?.response?.data?.message ||
          err?.message ||
          "Failed to create customer. Please try again."
      );
    } finally {
      isCreatingCustomerRef.current = false;
      setIsCreatingCustomer(false);
    }
  };

  return {
    customers,
    setCustomers,
    customerMeta,
    setCustomerMeta,
    customerSearch,
    setCustomerSearch,
    isCustomerDropdownOpen,
    setIsCustomerDropdownOpen,
    selectedCustomer,
    setSelectedCustomer,
    isLoadingCustomers,
    isLoadingMoreCustomers,
    loadMoreCustomers,
    handleSelectCustomer,
    showAddCustomerModal,
    setShowAddCustomerModal,
    newCustomerForm,
    setNewCustomerForm,
    isCreatingCustomer,
    customerFormError,
    setCustomerFormError,
    handleCreateCustomer,
    customerName,
    setCustomerName,
    customerPhone,
    setCustomerPhone,
  };
}
