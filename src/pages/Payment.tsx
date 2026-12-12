import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import PageHero from "../components/PageHero";
import { api } from "../api";
import { useAuth } from "../context/useAuth";

type Course = {
  id?: string | number;
  _id?: string;
  programId?: string;
  name: string;
  price: number;
  currency: string;
  includes?: string[];
};

export default function Payment() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [courses, setCourses] = useState<Course[]>([]);
  const [selectedId, setSelectedId] = useState<string>("");
  const [amountType, setAmountType] = useState("deposit");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [paypalLoading, setPaypalLoading] = useState(false);
  const [coursesLoading, setCoursesLoading] = useState(true);

  // Get unique course ID
  function getCourseKey(course: Course): string {
    return String(course.id ?? course._id ?? course.programId ?? "");
  }

  // LOAD COURSES
  useEffect(() => {
    let mounted = true;

    async function loadCourses() {
      try {
        setCoursesLoading(true);
        setError(null);

        const response = await api<any>("/api/courses");

        // DEBUGGING LOGS
        console.log("================================");
        console.log("COURSE API RESPONSE:", response);
        console.log("COURSE DATA:", response?.courses);

        const rawCourses = Array.isArray(response)
          ? response
          : (response?.courses ??
            response?.data?.courses ??
            response?.data ??
            []);

        console.log("RAW COURSE LIST:", rawCourses);

        if (!Array.isArray(rawCourses)) {
          throw new Error("Invalid courses response from server.");
        }

        rawCourses.forEach((course: any, index: number) => {
          console.log("COURSE NUMBER:", index + 1);
          console.log("FULL COURSE:", course);
          console.log("COURSE ID:", course?.id);
          console.log("COURSE _ID:", course?._id);
          console.log("PROGRAM ID:", course?.programId);
          console.log("ID TYPE:", typeof course?.id);
          console.log("================================");
        });

        // Validate course records
        const validCourses: Course[] = rawCourses.filter(
          (course: any) =>
            course &&
            (course.id != null ||
              course._id != null ||
              course.programId != null) &&
            course.name,
        );

        console.log("VALID COURSES:", validCourses);

        if (!mounted) return;

        setCourses(validCourses);

        if (validCourses.length > 0) {
          const userProgramId = String(user?.programId ?? "");

          const matchingCourse = validCourses.find(
            (course) =>
              String(course.programId ?? course.id ?? course._id ?? "") ===
              userProgramId,
          );

          setSelectedId(
            matchingCourse
              ? getCourseKey(matchingCourse)
              : getCourseKey(validCourses[0]),
          );
        } else {
          setSelectedId("");
          setError(
            "No courses were returned. Please check your course database and API.",
          );
        }
      } catch (err) {
        console.error("COURSE FETCH ERROR:", err);

        if (mounted) {
          setError(
            err instanceof Error ? err.message : "Unable to load courses.",
          );
        }
      } finally {
        if (mounted) {
          setCoursesLoading(false);
        }
      }
    }

    loadCourses();

    return () => {
      mounted = false;
    };
  }, [user?.programId]);

  // SELECTED COURSE
  const selected = courses.find(
    (course) => getCourseKey(course) === selectedId,
  );

  // VALIDATE STRING PROGRAM ID
  function getValidProgramId(): string | null {
    if (!selected) {
      setError("Please select a course.");
      return null;
    }

    const programId = String(
      selected.programId ?? selected.id ?? selected._id ?? "",
    ).trim();

    console.log("SELECTED COURSE:", selected);
    console.log("PAYMENT PROGRAM ID:", programId);
    console.log("PROGRAM ID TYPE:", typeof programId);

    if (!programId) {
      setError("Please select a valid course.");
      console.error("INVALID PROGRAM ID:", selected);
      return null;
    }

    return programId;
  }

  // STRIPE CHECKOUT
  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (loading || paypalLoading || coursesLoading) return;

    setError(null);

    const programId = getValidProgramId();

    if (!programId) return;

    setLoading(true);

    const data = new FormData(e.currentTarget);

    try {
      const payload = {
        programId,
        amountType,
        billingName: String(data.get("cardname") || ""),
        billingAddress: String(data.get("billingAddress") || ""),
      };

      console.log("STRIPE PAYMENT REQUEST:", payload);

      const result = await api<{
        url?: string;
        localTest?: boolean;
        payment?: {
          id?: number;
          status: string;
        };
      }>("/api/payments/checkout", {
        method: "POST",
        body: JSON.stringify(payload),
      });

      console.log("STRIPE PAYMENT RESPONSE:", result);

      if (result.url) {
        window.location.href = result.url;
        return;
      }

      if (result.localTest || result.payment?.status === "paid") {
        navigate(
          `/payment/confirmation?payment_id=${result.payment?.id ?? ""}`,
          { replace:  true},
        );
        return;
      }

      setError("Payment could not be completed. Please try again.");
    } catch (err) {
      console.error("STRIPE PAYMENT ERROR:", err);

      setError(err instanceof Error ? err.message : "Payment failed.");
    } finally {
      setLoading(false);
    }
  }

  // PAYPAL CHECKOUT
  async function payWithPayPal() {
    if (loading || paypalLoading || coursesLoading) return;

    setError(null);

    const programId = getValidProgramId();

    if (!programId) return;

    setPaypalLoading(true);

    const form = document.querySelector<HTMLFormElement>(".form-card");

    const data = form ? new FormData(form) : null;

    try {
      const payload = {
        programId,
        amountType,
        billingName: String(data?.get("cardname") || ""),
        billingAddress: String(data?.get("billingAddress") || ""),
      };

      console.log("PAYPAL PAYMENT REQUEST:", payload);

      const result = await api<{
        approvalUrl: string;
      }>("/api/payments/paypal/create-order", {
        method: "POST",
        body: JSON.stringify(payload),
      });

      console.log("PAYPAL PAYMENT RESPONSE:", result);

      if (!result.approvalUrl) {
        throw new Error("PayPal approval URL was not returned.");
      }

      window.location.href = result.approvalUrl;
    } catch (err) {
      console.error("PAYPAL PAYMENT ERROR:", err);

      setError(err instanceof Error ? err.message : "PayPal payment failed.");

      setPaypalLoading(false);
    }
  }

  return (
    <>
      <PageHero
        title="Payment"
        subtitle="Pay a deposit or settle your balance securely online."
        image="/images/office-front.jpg"
      />

      <section className="section">
        <div className="container split">
          <form className="form form-card" onSubmit={onSubmit}>
            {error && <div className="alert error">{error}</div>}

            {/* COURSE SELECTION */}
            <label>
              Course
              <select
                name="programId"
                value={selectedId}
                onChange={(e) => {
                  setSelectedId(e.target.value);
                  setError(null);
                }}
                required
                disabled={coursesLoading || courses.length === 0}
              >
                {coursesLoading ? (
                  <option value="">Loading courses...</option>
                ) : courses.length === 0 ? (
                  <option value="">No courses available</option>
                ) : (
                  courses.map((course) => (
                    <option
                      key={getCourseKey(course)}
                      value={getCourseKey(course)}
                    >
                      {course.name} — ${Number(course.price).toFixed(2)}
                    </option>
                  ))
                )}
              </select>
            </label>

            {/* PAYMENT AMOUNT */}
            <label>
              Amount
              <select
                name="amount"
                value={amountType}
                onChange={(e) => setAmountType(e.target.value)}
              >
                <option value="deposit">50% deposit</option>

                <option value="full">Pay in full</option>

                <option value="balance">Remaining balance</option>
              </select>
            </label>

            {/* BILLING NAME */}
            <label>
              Name on card
              <input
                required
                name="cardname"
                defaultValue={
                  user?.firstName
                    ? `${user.firstName} ${user.lastName || ""}`.trim()
                    : ""
                }
              />
            </label>

            {/* BILLING ADDRESS */}
            <label>
              Billing address
              <input
                name="billingAddress"
                placeholder="Street, City, State, ZIP"
              />
            </label>

            {/* CARD INFORMATION */}
            <label>
              Card number
              <input
                name="card"
                placeholder="Enter card details securely after clicking Pay now"
              />
            </label>

            <div className="grid-2">
              <label>
                Expiry
                <input name="exp" placeholder="MM/YY" />
              </label>

              <label>
                CVC
                <input name="cvc" placeholder="123" />
              </label>
            </div>

            {/* STRIPE BUTTON */}
            <button
              className="btn btn-gold"
              type="submit"
              disabled={loading || paypalLoading || coursesLoading || !selected}
            >
              {loading ? "Processing..." : "Pay now"}
            </button>

            {/* PAYPAL BUTTON */}
            <button
              className="btn"
              type="button"
              onClick={payWithPayPal}
              disabled={loading || paypalLoading || coursesLoading || !selected}
              style={{
                marginTop: 10,
                width: "100%",
              }}
            >
              {paypalLoading ? "Connecting to PayPal..." : "Pay with PayPal"}
            </button>

            <p className="meta">
              Your card details are not stored by Wolde Driving School. Stripe
              securely processes card payments. PayPal payments are processed
              securely by PayPal.
            </p>
          </form>

          {/* RIGHT SIDE */}
          <div>
            <img
              src="/images/office-front.jpg"
              alt="Driving school office"
              style={{
                borderRadius: 18,
                marginBottom: 16,
              }}
            />

            <h2>Need an invoice?</h2>

            <p>
              Email {user?.email} receipts can be issued from the office after a
              successful payment.
            </p>

            <Link to="/contact">Contact the office</Link>
          </div>
        </div>
      </section>
    </>
  );
}
